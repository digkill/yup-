use actix_web::{web, Error, HttpRequest, HttpResponse};
use sqlx::PgPool;

use crate::models::ad::Ad;
use crate::utils;

pub async fn list_active(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    query: web::Query<std::collections::HashMap<String, String>>,
) -> Result<HttpResponse, Error> {
    // allow anonymous? keep requiring token for now
    let _ = utils::extract_user_id_from_request(&req)?;
    let placement = query.get("placement").cloned().unwrap_or_else(|| "chat_top".to_string());

    let ads = sqlx::query_as!(
        Ad,
        r#"
        SELECT * FROM ads
        WHERE placement = $1 AND is_active = TRUE
        ORDER BY updated_at DESC, created_at DESC
        "#,
        placement
    )
    .fetch_all(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Ok().json(ads))
}
