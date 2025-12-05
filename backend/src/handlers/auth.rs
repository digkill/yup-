use actix_web::{web, HttpResponse, Error};
use sqlx::PgPool;
use bcrypt::{hash, verify, DEFAULT_COST};

use crate::models::user::{User, RegisterRequest, LoginRequest, AuthResponse, UserPublic};
use crate::utils;

pub async fn register(
    pool: web::Data<PgPool>,
    req: web::Json<RegisterRequest>,
) -> Result<HttpResponse, Error> {
    let password_hash = hash(&req.password, DEFAULT_COST)
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    let user = sqlx::query_as!(
        User,
        r#"
        INSERT INTO users (username, email, password_hash, display_name, status, created_at, updated_at)
        VALUES ($1, $2, $3, $4, 'offline', NOW(), NOW())
        RETURNING *
        "#,
        req.username,
        req.email,
        password_hash,
        req.display_name
    )
    .fetch_one(pool.get_ref())
    .await
    .map_err(|e| {
        if e.to_string().contains("unique") {
            actix_web::error::ErrorConflict("User already exists")
        } else {
            actix_web::error::ErrorInternalServerError(e)
        }
    })?;

    let token = utils::create_token(user.id)
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Ok().json(AuthResponse {
        token,
        user: UserPublic::from(user),
    }))
}

pub async fn login(
    pool: web::Data<PgPool>,
    req: web::Json<LoginRequest>,
) -> Result<HttpResponse, Error> {
    let user = sqlx::query_as!(
        User,
        "SELECT * FROM users WHERE email = $1",
        req.email
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
    .ok_or_else(|| actix_web::error::ErrorUnauthorized("Invalid credentials"))?;

    if !verify(&req.password, &user.password_hash)
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))? {
        return Err(actix_web::error::ErrorUnauthorized("Invalid credentials"));
    }

    if user.banned_at.is_some() {
        return Err(actix_web::error::ErrorForbidden("User is banned"));
    }

    // Update status to online
    sqlx::query!(
        "UPDATE users SET status = 'online', last_seen = NOW() WHERE id = $1",
        user.id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    let token = utils::create_token(user.id)
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Ok().json(AuthResponse {
        token,
        user: UserPublic::from(user),
    }))
}

pub async fn get_me(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;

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
