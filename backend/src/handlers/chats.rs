use actix_web::{web, HttpResponse, Error};
use sqlx::PgPool;
use uuid::Uuid;

use crate::models::chat::{Chat, ChatMember, CreateChatRequest};
use crate::utils;

pub async fn get_chats(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;

    let chats = sqlx::query_as!(
        Chat,
        r#"
        SELECT DISTINCT c.* FROM chats c
        INNER JOIN chat_members cm ON c.id = cm.chat_id
        WHERE cm.user_id = $1
        ORDER BY c.updated_at DESC
        "#,
        user_id
    )
    .fetch_all(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Ok().json(chats))
}

pub async fn create_chat(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    body: web::Json<CreateChatRequest>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;

    // For direct chats, check if a chat already exists between these two users
    if body.chat_type == "direct" && body.member_ids.len() == 1 {
        let other_user_id = body.member_ids[0];
        
        // Check if a direct chat already exists between these users
        // We need to find a chat where both users are members
        let existing_chat = sqlx::query_as!(
            Chat,
            r#"
            SELECT c.* FROM chats c
            INNER JOIN chat_members cm1 ON c.id = cm1.chat_id
            INNER JOIN chat_members cm2 ON c.id = cm2.chat_id
            WHERE c.chat_type = 'direct'
            AND cm1.user_id = $1
            AND cm2.user_id = $2
            LIMIT 1
            "#,
            user_id,
            other_user_id
        )
        .fetch_optional(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

        if let Some(chat) = existing_chat {
            return Ok(HttpResponse::Ok().json(chat));
        }
    }

    let chat = sqlx::query_as!(
        Chat,
        r#"
        INSERT INTO chats (chat_type, name, description, created_by, created_at, updated_at)
        VALUES ($1, $2, $3, $4, NOW(), NOW())
        RETURNING *
        "#,
        body.chat_type,
        body.name,
        body.description,
        user_id
    )
    .fetch_one(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    // Add creator as member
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

    // Add other members
    for member_id in &body.member_ids {
        sqlx::query!(
            r#"
            INSERT INTO chat_members (chat_id, user_id, role, joined_at)
            VALUES ($1, $2, 'member', NOW())
            ON CONFLICT DO NOTHING
            "#,
            chat.id,
            member_id
        )
        .execute(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    }

    Ok(HttpResponse::Created().json(chat))
}

pub async fn get_chat(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let chat_id = path.into_inner();

    // Check if user is member
    let member = sqlx::query_as!(
        ChatMember,
        "SELECT * FROM chat_members WHERE chat_id = $1 AND user_id = $2",
        chat_id,
        user_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    if member.is_none() {
        return Err(actix_web::error::ErrorForbidden("Not a member of this chat"));
    }

    let chat = sqlx::query_as!(
        Chat,
        "SELECT * FROM chats WHERE id = $1",
        chat_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
    .ok_or_else(|| actix_web::error::ErrorNotFound("Chat not found"))?;

    Ok(HttpResponse::Ok().json(chat))
}

pub async fn get_members(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let chat_id = path.into_inner();

    // Check if user is member
    let member = sqlx::query_as!(
        ChatMember,
        "SELECT * FROM chat_members WHERE chat_id = $1 AND user_id = $2",
        chat_id,
        user_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    if member.is_none() {
        return Err(actix_web::error::ErrorForbidden("Not a member of this chat"));
    }

    let members = sqlx::query_as!(
        ChatMember,
        "SELECT * FROM chat_members WHERE chat_id = $1",
        chat_id
    )
    .fetch_all(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Ok().json(members))
}

pub async fn add_member(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
    body: web::Json<serde_json::Value>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let chat_id = path.into_inner();
    let new_member_id: Uuid = serde_json::from_value(body["user_id"].clone())
        .map_err(|_| actix_web::error::ErrorBadRequest("Invalid user_id"))?;

    // Check if user is admin/owner
    let member = sqlx::query_as!(
        ChatMember,
        "SELECT * FROM chat_members WHERE chat_id = $1 AND user_id = $2",
        chat_id,
        user_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
    .ok_or_else(|| actix_web::error::ErrorForbidden("Not a member of this chat"))?;

    if member.role.as_deref() != Some("admin") && member.role.as_deref() != Some("owner") {
        return Err(actix_web::error::ErrorForbidden("Insufficient permissions"));
    }

    sqlx::query!(
        r#"
        INSERT INTO chat_members (chat_id, user_id, role, joined_at)
        VALUES ($1, $2, 'member', NOW())
        ON CONFLICT DO NOTHING
        "#,
        chat_id,
        new_member_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Created().finish())
}
