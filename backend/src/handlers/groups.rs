use actix_web::{web, HttpResponse, Error};
use sqlx::PgPool;
use uuid::Uuid;

use crate::models::group::{CreateGroupRequest, UpdateGroupRequest};
use crate::models::chat::{Chat, ChatMember};
use crate::utils;

pub async fn create_group(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    body: web::Json<CreateGroupRequest>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;

    let chat = sqlx::query_as!(
        Chat,
        r#"
        INSERT INTO chats (chat_type, name, description, avatar_path, created_by, created_at, updated_at)
        VALUES ('group', $1, $2, $3, $4, NOW(), NOW())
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

pub async fn get_group(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let group_id = path.into_inner();

    // Check if user is member
    let member = sqlx::query_as!(
        ChatMember,
        "SELECT * FROM chat_members WHERE chat_id = $1 AND user_id = $2",
        group_id,
        user_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    if member.is_none() {
        return Err(actix_web::error::ErrorForbidden("Not a member of this group"));
    }

    let chat = sqlx::query_as!(
        Chat,
        "SELECT * FROM chats WHERE id = $1 AND chat_type = 'group'",
        group_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
    .ok_or_else(|| actix_web::error::ErrorNotFound("Group not found"))?;

    Ok(HttpResponse::Ok().json(chat))
}

pub async fn delete_group(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let group_id = path.into_inner();

    // Ensure chat exists and is a group
    let chat = sqlx::query_as!(
        Chat,
        "SELECT * FROM chats WHERE id = $1 AND chat_type = 'group'",
        group_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
    .ok_or_else(|| actix_web::error::ErrorNotFound("Group not found"))?;

    // Check permissions: creator or owner role
    let member = sqlx::query_as!(
        ChatMember,
        "SELECT * FROM chat_members WHERE chat_id = $1 AND user_id = $2",
        group_id,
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
        return Err(actix_web::error::ErrorForbidden("Only owner can delete group"));
    }

    sqlx::query!("DELETE FROM chats WHERE id = $1", group_id)
        .execute(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::NoContent().finish())
}

pub async fn update_group(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
    body: web::Json<UpdateGroupRequest>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let group_id = path.into_inner();

    // Check if user is admin/owner
    let member = sqlx::query_as!(
        ChatMember,
        "SELECT * FROM chat_members WHERE chat_id = $1 AND user_id = $2",
        group_id,
        user_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
    .ok_or_else(|| actix_web::error::ErrorForbidden("Not a member of this group"))?;

    if member.role.as_deref() != Some("admin") && member.role.as_deref() != Some("owner") {
        return Err(actix_web::error::ErrorForbidden("Insufficient permissions"));
    }

    if let Some(name) = &body.name {
        sqlx::query!(
            "UPDATE chats SET name = $1, updated_at = NOW() WHERE id = $2",
            name,
            group_id
        )
        .execute(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    }

    if let Some(description) = &body.description {
        sqlx::query!(
            "UPDATE chats SET description = $1, updated_at = NOW() WHERE id = $2",
            description,
            group_id
        )
        .execute(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    }

    if let Some(avatar_path) = &body.avatar_path {
        sqlx::query!(
            "UPDATE chats SET avatar_path = $1, updated_at = NOW() WHERE id = $2",
            avatar_path,
            group_id
        )
        .execute(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    }

    let chat = sqlx::query_as!(
        Chat,
        "SELECT * FROM chats WHERE id = $1",
        group_id
    )
    .fetch_one(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Ok().json(chat))
}

pub async fn get_members(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let group_id = path.into_inner();

    // Check if user is member
    let member = sqlx::query_as!(
        ChatMember,
        "SELECT * FROM chat_members WHERE chat_id = $1 AND user_id = $2",
        group_id,
        user_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    if member.is_none() {
        return Err(actix_web::error::ErrorForbidden("Not a member of this group"));
    }

    let members = sqlx::query_as!(
        ChatMember,
        "SELECT * FROM chat_members WHERE chat_id = $1",
        group_id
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
    let group_id = path.into_inner();
    let new_member_id: Uuid = serde_json::from_value(body["user_id"].clone())
        .map_err(|_| actix_web::error::ErrorBadRequest("Invalid user_id"))?;

    // Check if user is admin/owner
    let member = sqlx::query_as!(
        ChatMember,
        "SELECT * FROM chat_members WHERE chat_id = $1 AND user_id = $2",
        group_id,
        user_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
    .ok_or_else(|| actix_web::error::ErrorForbidden("Not a member of this group"))?;

    if member.role.as_deref() != Some("admin") && member.role.as_deref() != Some("owner") {
        return Err(actix_web::error::ErrorForbidden("Insufficient permissions"));
    }

    sqlx::query!(
        r#"
        INSERT INTO chat_members (chat_id, user_id, role, joined_at)
        VALUES ($1, $2, 'member', NOW())
        ON CONFLICT DO NOTHING
        "#,
        group_id,
        new_member_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Created().finish())
}

pub async fn remove_member(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    path: web::Path<(Uuid, Uuid)>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let (group_id, target_user_id) = path.into_inner();

    // Check if user is admin/owner
    let member = sqlx::query_as!(
        ChatMember,
        "SELECT * FROM chat_members WHERE chat_id = $1 AND user_id = $2",
        group_id,
        user_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
    .ok_or_else(|| actix_web::error::ErrorForbidden("Not a member of this group"))?;

    if member.role.as_deref() != Some("admin") && member.role.as_deref() != Some("owner") {
        return Err(actix_web::error::ErrorForbidden("Insufficient permissions"));
    }

    sqlx::query!(
        "DELETE FROM chat_members WHERE chat_id = $1 AND user_id = $2",
        group_id,
        target_user_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::NoContent().finish())
}
