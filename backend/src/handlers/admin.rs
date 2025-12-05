use std::{collections::HashMap, fs::File, io::BufRead, io::BufReader};

use actix_web::{web, Error, HttpRequest, HttpResponse};
use sqlx::PgPool;
// System metrics are intentionally lightweight to avoid platform-specific issues.
use uuid::Uuid;

use crate::{
    maintenance,
    models::{
        chat::Chat,
        message::MessageWithSender,
        file::File as FileModel,
        sticker::{CreateStickerPackRequest, CreateStickerRequest, Sticker, StickerPack, UpdateStickerPackRequest, UpdateStickerRequest},
        user::{User, UserPublic},
        ad::{Ad, CreateAdRequest, UpdateAdRequest},
    },
    utils,
};

/// Drop schema, re-run migrations, optionally seed demo data (ignored in production).
pub async fn reset(
    pool: web::Data<PgPool>,
    query: web::Query<HashMap<String, String>>,
) -> Result<HttpResponse, Error> {
    let app_env = std::env::var("APP_ENV").unwrap_or_else(|_| "development".to_string());
    let seed_requested = query
        .get("seed")
        .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
        .unwrap_or(false);

    let outcome = maintenance::reset_database(pool.get_ref(), seed_requested, &app_env)
        .await
        .map_err(|e| {
            log::error!("Reset failed: {:?}", e);
            actix_web::error::ErrorInternalServerError(e)
        })?;

    Ok(HttpResponse::Ok().json(serde_json::json!({
        "status": "ok",
        "env": outcome.env,
        "seeded": outcome.seeded,
        "users_created": outcome.users_created,
        "chats_created": outcome.chats_created
    })))
}

async fn ensure_admin(req: &HttpRequest, pool: &PgPool) -> Result<Uuid, actix_web::Error> {
    let user_id = utils::extract_user_id_from_request(req)?;
    let record = sqlx::query!(
        "SELECT is_admin, banned_at FROM users WHERE id = $1",
        user_id
    )
    .fetch_optional(pool)
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    if let Some(row) = record {
        if row.is_admin && row.banned_at.is_none() {
            return Ok(user_id);
        }
    }
    Err(actix_web::error::ErrorForbidden("Admin access required"))
}

pub async fn list_users(
    req: HttpRequest,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let users = sqlx::query_as!(
        UserPublic,
        r#"
        SELECT id, username, email, display_name, bio, avatar_path, status, banned_at, is_admin, last_seen
        FROM users
        ORDER BY created_at DESC
        "#
    )
    .fetch_all(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().json(users))
}

pub async fn ban_user(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let user_id = path.into_inner();
    sqlx::query!(
        "UPDATE users SET banned_at = NOW(), status = 'banned' WHERE id = $1",
        user_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().finish())
}

pub async fn unban_user(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let user_id = path.into_inner();
    sqlx::query!(
        "UPDATE users SET banned_at = NULL WHERE id = $1",
        user_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().finish())
}

pub async fn list_chats(
    req: HttpRequest,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let chats = sqlx::query_as!(
        Chat,
        r#"SELECT * FROM chats ORDER BY updated_at DESC"#
    )
    .fetch_all(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().json(chats))
}

#[derive(serde::Deserialize)]
pub struct RenameChatRequest {
    pub name: Option<String>,
    pub description: Option<String>,
}

pub async fn rename_chat(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
    body: web::Json<RenameChatRequest>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let chat_id = path.into_inner();
    sqlx::query!(
        r#"
        UPDATE chats
        SET name = COALESCE($1, name),
            description = COALESCE($2, description),
            updated_at = NOW()
        WHERE id = $3
        "#,
        body.name,
        body.description,
        chat_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().finish())
}

pub async fn archive_chat(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let chat_id = path.into_inner();
    sqlx::query!(
        "UPDATE chats SET archived = TRUE, updated_at = NOW() WHERE id = $1",
        chat_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().finish())
}

pub async fn unarchive_chat(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let chat_id = path.into_inner();
    sqlx::query!(
        "UPDATE chats SET archived = FALSE, updated_at = NOW() WHERE id = $1",
        chat_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().finish())
}

pub async fn get_chat_messages(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
    query: web::Query<HashMap<String, String>>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let chat_id = path.into_inner();
    let limit: i64 = query.get("limit").and_then(|v| v.parse().ok()).unwrap_or(50);
    let offset: i64 = query.get("offset").and_then(|v| v.parse().ok()).unwrap_or(0);

    let messages = sqlx::query_as!(
        crate::models::message::Message,
        r#"
        SELECT * FROM messages 
        WHERE chat_id = $1
        ORDER BY created_at ASC
        LIMIT $2 OFFSET $3
        "#,
        chat_id,
        limit,
        offset
    )
    .fetch_all(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    let mut result = Vec::new();
    for msg in messages {
        let sender = sqlx::query_as!(
            User,
            "SELECT * FROM users WHERE id = $1",
            msg.sender_id
        )
        .fetch_one(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

        let file = if let Some(file_id) = msg.file_id {
            sqlx::query_as!(
                FileModel,
                "SELECT * FROM files WHERE id = $1",
                file_id
            )
            .fetch_optional(pool.get_ref())
            .await
            .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
            .map(|f| crate::models::file::FilePublic::from(f))
        } else {
            None
        };

        result.push(MessageWithSender {
            id: msg.id,
            chat_id: msg.chat_id,
            sender: UserPublic::from(sender),
            content: msg.content,
            message_type: msg.message_type,
            file,
            reply_to_id: msg.reply_to_id,
            edited_at: msg.edited_at,
            created_at: msg.created_at,
        });
    }

    Ok(HttpResponse::Ok().json(result))
}

pub async fn list_packs(
    req: HttpRequest,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let packs = sqlx::query_as!(
        StickerPack,
        r#"SELECT * FROM sticker_packs ORDER BY created_at DESC"#
    )
    .fetch_all(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().json(packs))
}

pub async fn create_pack(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    body: web::Json<CreateStickerPackRequest>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let pack = sqlx::query_as!(
        StickerPack,
        r#"
        INSERT INTO sticker_packs (name, description, is_active, created_at, updated_at)
        VALUES ($1, $2, COALESCE($3, TRUE), NOW(), NOW())
        RETURNING *
        "#,
        body.name,
        body.description,
        body.is_active
    )
    .fetch_one(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Created().json(pack))
}

pub async fn update_pack(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
    body: web::Json<UpdateStickerPackRequest>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let pack_id = path.into_inner();
    sqlx::query!(
        r#"
        UPDATE sticker_packs
        SET name = COALESCE($1, name),
            description = COALESCE($2, description),
            is_active = COALESCE($3, is_active),
            updated_at = NOW()
        WHERE id = $4
        "#,
        body.name,
        body.description,
        body.is_active,
        pack_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().finish())
}

pub async fn delete_pack(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let pack_id = path.into_inner();
    sqlx::query!("DELETE FROM sticker_packs WHERE id = $1", pack_id)
        .execute(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().finish())
}

pub async fn list_stickers(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let pack_id = path.into_inner();
    let stickers = sqlx::query_as!(
        Sticker,
        r#"SELECT * FROM stickers WHERE pack_id = $1 ORDER BY created_at DESC"#,
        pack_id
    )
    .fetch_all(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().json(stickers))
}

pub async fn create_sticker(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
    body: web::Json<CreateStickerRequest>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let pack_id = path.into_inner();
    let sticker = sqlx::query_as!(
        Sticker,
        r#"
        INSERT INTO stickers (pack_id, name, image_url, is_active, created_at, updated_at)
        VALUES ($1, $2, $3, COALESCE($4, TRUE), NOW(), NOW())
        RETURNING *
        "#,
        pack_id,
        body.name,
        body.image_url,
        body.is_active
    )
    .fetch_one(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Created().json(sticker))
}

pub async fn update_sticker(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
    body: web::Json<UpdateStickerRequest>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let sticker_id = path.into_inner();
    sqlx::query!(
        r#"
        UPDATE stickers
        SET name = COALESCE($1, name),
            image_url = COALESCE($2, image_url),
            is_active = COALESCE($3, is_active),
            updated_at = NOW()
        WHERE id = $4
        "#,
        body.name,
        body.image_url,
        body.is_active,
        sticker_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().finish())
}

pub async fn delete_sticker(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let sticker_id = path.into_inner();
    sqlx::query!("DELETE FROM stickers WHERE id = $1", sticker_id)
        .execute(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().finish())
}

pub async fn list_ads(
    req: HttpRequest,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let ads = sqlx::query_as!(Ad, r#"SELECT * FROM ads ORDER BY updated_at DESC"#)
        .fetch_all(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().json(ads))
}

pub async fn create_ad(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    body: web::Json<CreateAdRequest>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let ad = sqlx::query_as!(
        Ad,
        r#"
        INSERT INTO ads (title, content, image_url, link_url, placement, ad_type, is_active, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7, TRUE), NOW(), NOW())
        RETURNING *
        "#,
        body.title,
        body.content,
        body.image_url,
        body.link_url,
        body.placement,
        body.ad_type,
        body.is_active
    )
    .fetch_one(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Created().json(ad))
}

pub async fn update_ad(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
    body: web::Json<UpdateAdRequest>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let ad_id = path.into_inner();
    sqlx::query!(
        r#"
        UPDATE ads
        SET title = COALESCE($1, title),
            content = COALESCE($2, content),
            image_url = COALESCE($3, image_url),
            link_url = COALESCE($4, link_url),
            placement = COALESCE($5, placement),
            ad_type = COALESCE($6, ad_type),
            is_active = COALESCE($7, is_active),
            updated_at = NOW()
        WHERE id = $8
        "#,
        body.title,
        body.content,
        body.image_url,
        body.link_url,
        body.placement,
        body.ad_type,
        body.is_active,
        ad_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().finish())
}

pub async fn delete_ad(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let ad_id = path.into_inner();
    sqlx::query!("DELETE FROM ads WHERE id = $1", ad_id)
        .execute(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().finish())
}

pub async fn toggle_ad(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let ad_id = path.into_inner();
    sqlx::query!(
        r#"UPDATE ads SET is_active = NOT is_active, updated_at = NOW() WHERE id = $1"#,
        ad_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    Ok(HttpResponse::Ok().finish())
}

pub async fn system_health(
    req: HttpRequest,
    pool: web::Data<PgPool>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let load = serde_json::json!({ "one": 0.0, "five": 0.0, "fifteen": 0.0 });
    let total_mem: u64 = 0;
    let used_mem: u64 = 0;
    let uptime: u64 = 0;

    let idle: u32 = pool.num_idle() as u32;
    let connections: u32 = pool.size();
    let acquired = connections.saturating_sub(idle);

    let pool_status = serde_json::json!({
        "connections": connections,
        "acquired": acquired,
        "idle": idle,
    });

    Ok(HttpResponse::Ok().json(serde_json::json!({
        "uptime_seconds": uptime,
        "memory": { "used": used_mem, "total": total_mem },
        "load_average": load,
        "db_pool": pool_status,
    })))
}

pub async fn system_logs(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    query: web::Query<HashMap<String, String>>,
) -> Result<HttpResponse, Error> {
    ensure_admin(&req, pool.get_ref()).await?;
    let log_path = std::env::var("LOG_FILE").unwrap_or_else(|_| "server.log".to_string());
    let lines: usize = query.get("lines").and_then(|v| v.parse().ok()).unwrap_or(200);

    match tail_lines(&log_path, lines) {
        Ok(content) => Ok(HttpResponse::Ok().json(serde_json::json!({ "file": log_path, "lines": content }))),
        Err(e) => {
            log::warn!("Failed to read log file {}: {:?}", log_path, e);
            Err(actix_web::error::ErrorInternalServerError("Unable to read log file"))
        }
    }
}

fn tail_lines(path: &str, count: usize) -> std::io::Result<Vec<String>> {
    let file = File::open(path)?;
    let reader = BufReader::new(file);
    let mut lines = Vec::new();
    for line in reader.lines() {
        lines.push(line?);
    }
    let len = lines.len();
    let start = len.saturating_sub(count);
    Ok(lines[start..].to_vec())
}
