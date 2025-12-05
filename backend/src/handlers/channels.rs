use actix_web::{web, HttpResponse, Error};
use sqlx::PgPool;
use uuid::Uuid;

use crate::models::channel::{CreateChannelRequest, UpdateChannelRequest};
use crate::models::chat::{Chat, ChatMember};
use crate::utils;

pub async fn create_channel(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    body: web::Json<CreateChannelRequest>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;

    let chat = sqlx::query_as!(
        Chat,
        r#"
        INSERT INTO chats (chat_type, name, description, avatar_path, created_by, created_at, updated_at)
        VALUES ('channel', $1, $2, $3, $4, NOW(), NOW())
        RETURNING *
        "#,
        body.name,
        body.description,
        body.avatar_path,
        user_id
    )
    .fetch_one(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    // Add creator as owner
    sqlx::query!(
        r#"
        INSERT INTO chat_members (chat_id, user_id, role, joined_at)
        VALUES ($1, $2, 'owner', NOW())
        "#,
        chat.id,
        user_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Created().json(chat))
}

pub async fn get_channel(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    let _user_id = utils::extract_user_id_from_request(&req)?;
    let channel_id = path.into_inner();

    let chat = sqlx::query_as!(
        Chat,
        "SELECT * FROM chats WHERE id = $1 AND chat_type = 'channel'",
        channel_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
    .ok_or_else(|| actix_web::error::ErrorNotFound("Channel not found"))?;

    Ok(HttpResponse::Ok().json(chat))
}

pub async fn update_channel(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
    body: web::Json<UpdateChannelRequest>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let channel_id = path.into_inner();

    // Check if user is admin/owner
    let member = sqlx::query_as!(
        ChatMember,
        "SELECT * FROM chat_members WHERE chat_id = $1 AND user_id = $2",
        channel_id,
        user_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
    .ok_or_else(|| actix_web::error::ErrorForbidden("Not a member of this channel"))?;

    if member.role.as_deref() != Some("admin") && member.role.as_deref() != Some("owner") {
        return Err(actix_web::error::ErrorForbidden("Insufficient permissions"));
    }

    if let Some(name) = &body.name {
        sqlx::query!(
            "UPDATE chats SET name = $1, updated_at = NOW() WHERE id = $2",
            name,
            channel_id
        )
        .execute(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    }

    if let Some(description) = &body.description {
        sqlx::query!(
            "UPDATE chats SET description = $1, updated_at = NOW() WHERE id = $2",
            description,
            channel_id
        )
        .execute(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    }

    if let Some(avatar_path) = &body.avatar_path {
        sqlx::query!(
            "UPDATE chats SET avatar_path = $1, updated_at = NOW() WHERE id = $2",
            avatar_path,
            channel_id
        )
        .execute(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    }

    let chat = sqlx::query_as!(
        Chat,
        "SELECT * FROM chats WHERE id = $1",
        channel_id
    )
    .fetch_one(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Ok().json(chat))
}

pub async fn delete_channel(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let channel_id = path.into_inner();

    let chat = sqlx::query_as!(
        Chat,
        "SELECT * FROM chats WHERE id = $1 AND chat_type = 'channel'",
        channel_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
    .ok_or_else(|| actix_web::error::ErrorNotFound("Channel not found"))?;

    // Permit delete only for creator or owner role
    let member = sqlx::query_as!(
        ChatMember,
        "SELECT * FROM chat_members WHERE chat_id = $1 AND user_id = $2",
        channel_id,
        user_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    let is_owner = member
        .as_ref()
        .and_then(|m| m.role.as_deref())
        .map(|r| r == "owner")
        .unwrap_or(false);

    if chat.created_by != user_id && !is_owner {
        return Err(actix_web::error::ErrorForbidden("Only owner can delete channel"));
    }

    sqlx::query!("DELETE FROM chats WHERE id = $1", channel_id)
        .execute(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::NoContent().finish())
}
