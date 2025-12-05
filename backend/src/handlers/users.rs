use actix_web::{web, HttpResponse, Error};
use actix_multipart::Multipart;
use futures_util::StreamExt;
use sqlx::PgPool;
use uuid::Uuid;

use crate::models::user::{User, UserPublic, UpdateProfileRequest};
use crate::utils;
use crate::storage::StorageService;

pub async fn get_user(
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    let user_id = path.into_inner();

    let user = sqlx::query_as!(
        User,
        "SELECT * FROM users WHERE id = $1",
        user_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
    .ok_or_else(|| actix_web::error::ErrorNotFound("User not found"))?;

    Ok(HttpResponse::Ok().json(UserPublic::from(user)))
}

pub async fn search_users(
    pool: web::Data<PgPool>,
    query: web::Query<std::collections::HashMap<String, String>>,
) -> Result<HttpResponse, Error> {
    let search_term = query.get("q")
        .ok_or_else(|| actix_web::error::ErrorBadRequest("Missing search query"))?;

    let users = sqlx::query_as!(
        User,
        r#"
        SELECT * FROM users 
        WHERE username ILIKE $1 OR display_name ILIKE $1 OR email ILIKE $1
        LIMIT 50
        "#,
        format!("%{}%", search_term)
    )
    .fetch_all(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    let public_users: Vec<UserPublic> = users.into_iter().map(UserPublic::from).collect();

    Ok(HttpResponse::Ok().json(public_users))
}

pub async fn get_avatar(
    pool: web::Data<PgPool>,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    let user_id = path.into_inner();

    let user = sqlx::query_as!(
        User,
        "SELECT * FROM users WHERE id = $1",
        user_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
    .ok_or_else(|| actix_web::error::ErrorNotFound("User not found"))?;

    if let Some(avatar_path) = user.avatar_path {
        Ok(HttpResponse::Ok()
            .content_type("image/jpeg")
            .body(std::fs::read(avatar_path).unwrap_or_default()))
    } else {
        Ok(HttpResponse::NotFound().finish())
    }
}

pub async fn upload_avatar(
    pool: web::Data<PgPool>,
    storage: web::Data<StorageService>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
    mut payload: Multipart,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let target_user_id = path.into_inner();

    if user_id != target_user_id {
        return Err(actix_web::error::ErrorForbidden("Cannot update other user's avatar"));
    }

    let mut file_bytes: Vec<u8> = Vec::new();
    let mut content_type = "image/jpeg".to_string();

    while let Some(item) = payload.next().await {
        let mut field = item.map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
        let disposition = field.content_disposition().clone();
        if disposition.get_name() == Some("file") {
            if let Some(mime) = field.content_type() {
                content_type = mime.to_string();
            }
            while let Some(chunk) = field.next().await {
                let data = chunk.map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
                file_bytes.extend_from_slice(&data);
            }
        }
    }

    if file_bytes.is_empty() {
        return Err(actix_web::error::ErrorBadRequest("No file uploaded"));
    }

    let avatar_id = Uuid::new_v4();
    let file_path = storage
        .upload_file(avatar_id, &file_bytes, &content_type)
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e.to_string()))?;

    sqlx::query!(
        "UPDATE users SET avatar_path = $1 WHERE id = $2",
        file_path,
        user_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Ok().json(serde_json::json!({
        "avatar_path": file_path
    })))
}

pub async fn update_profile(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
    body: web::Json<UpdateProfileRequest>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let target_user_id = path.into_inner();

    if user_id != target_user_id {
        return Err(actix_web::error::ErrorForbidden("Cannot update other user's profile"));
    }

    if let Some(display_name) = &body.display_name {
        sqlx::query!(
            "UPDATE users SET display_name = $1, updated_at = NOW() WHERE id = $2",
            display_name,
            user_id
        )
        .execute(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    }

    if let Some(bio) = &body.bio {
        sqlx::query!(
            "UPDATE users SET bio = $1, updated_at = NOW() WHERE id = $2",
            bio,
            user_id
        )
        .execute(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;
    }

    let user = sqlx::query_as!(
        User,
        "SELECT * FROM users WHERE id = $1",
        user_id
    )
    .fetch_one(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Ok().json(UserPublic::from(user)))
}
