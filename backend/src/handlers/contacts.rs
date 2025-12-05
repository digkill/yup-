use actix_web::{web, HttpResponse, Error};
use sqlx::PgPool;
use uuid::Uuid;
use serde_json;

use crate::models::contact::{Contact, AddContactRequest};
use crate::models::user::User;
use crate::utils;

pub async fn get_contacts(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;

    let contacts = sqlx::query_as!(
        Contact,
        "SELECT * FROM contacts WHERE user_id = $1",
        user_id
    )
    .fetch_all(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    let contact_ids: Vec<Uuid> = contacts.iter().map(|c| c.contact_id).collect();

    let users = sqlx::query_as!(
        User,
        "SELECT * FROM users WHERE id = ANY($1)",
        &contact_ids[..]
    )
    .fetch_all(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    use crate::models::user::UserPublic;
    let public_users: Vec<UserPublic> = users.into_iter().map(UserPublic::from).collect();

    Ok(HttpResponse::Ok().json(public_users))
}

pub async fn add_contact(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    body: web::Json<AddContactRequest>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;

    if user_id == body.contact_id {
        return Err(actix_web::error::ErrorBadRequest(
            serde_json::json!({"error": "Cannot add yourself as contact"}).to_string()
        ));
    }

    // Check if contact already exists
    let existing = sqlx::query_as!(
        Contact,
        "SELECT * FROM contacts WHERE user_id = $1 AND contact_id = $2",
        user_id,
        body.contact_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    if existing.is_some() {
        return Err(actix_web::error::ErrorConflict(
            serde_json::json!({"error": "Contact already exists"}).to_string()
        ));
    }

    let contact = sqlx::query_as!(
        Contact,
        r#"
        INSERT INTO contacts (user_id, contact_id, created_at)
        VALUES ($1, $2, NOW())
        RETURNING *
        "#,
        user_id,
        body.contact_id
    )
    .fetch_one(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Created().json(contact))
}

pub async fn remove_contact(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let contact_id = path.into_inner();

    sqlx::query!(
        "DELETE FROM contacts WHERE user_id = $1 AND contact_id = $2",
        user_id,
        contact_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::NoContent().finish())
}

