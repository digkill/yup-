use actix_web::{web, HttpResponse, Error};
use actix_multipart::Multipart;
use futures_util::StreamExt;
use sqlx::PgPool;
use uuid::Uuid;
use std::path::Path;

use crate::models::file::{File, FilePublic};
use crate::utils;
use crate::storage::StorageService;

pub async fn upload_file(
    pool: web::Data<PgPool>,
    storage: web::Data<StorageService>,
    req: actix_web::HttpRequest,
    mut payload: Multipart,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;

    let mut filename = "file".to_string();
    let mut file_data = Vec::new();
    let mut mime_type = mime::APPLICATION_OCTET_STREAM.to_string();

    // Parse multipart form data
    while let Some(field) = payload.next().await {
        let mut field = field.map_err(|e| actix_web::error::ErrorInternalServerError(e.to_string()))?;
        
        let content_disposition = field.content_disposition();
        
        if field.name() == "file" {
            // Get filename from Content-Disposition header
            if let Some(disposition_filename) = content_disposition.get_filename() {
                filename = disposition_filename.to_string();
            }
            
            // Get content type
            if let Some(content_type) = field.content_type() {
                mime_type = content_type.to_string();
            }
            
            // Read file data
            while let Some(chunk) = field.next().await {
                let chunk = chunk.map_err(|e| actix_web::error::ErrorInternalServerError(e.to_string()))?;
                file_data.extend_from_slice(&chunk);
            }
        }
    }

    if file_data.is_empty() {
        return Err(actix_web::error::ErrorBadRequest("No file data received"));
    }

    let file_id = Uuid::new_v4();
    let mut final_mime_type = mime_type.clone();
    if final_mime_type == mime::APPLICATION_OCTET_STREAM.to_string() {
        if let Some(guess) = mime_guess::from_path(&filename).first() {
            final_mime_type = guess.to_string();
        }
    }
    let file_extension = Path::new(&filename)
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.to_string())
        .or_else(|| mime_guess::get_mime_extensions_str(&final_mime_type).and_then(|list| list.first().map(|s| s.to_string())))
        .unwrap_or_else(|| "bin".to_string());
    let stored_filename = format!("{}.{}", file_id, file_extension);

    // Upload to S3 or local storage
    let file_path = storage
        .upload_file(file_id, &file_data, &final_mime_type)
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e.to_string()))?;

    let file = sqlx::query_as!(
        File,
        r#"
        INSERT INTO files (id, user_id, filename, original_filename, file_path, mime_type, file_size, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
        RETURNING *
        "#,
        file_id,
        user_id,
        stored_filename,
        filename,
        file_path,
        final_mime_type,
        file_data.len() as i64
    )
    .fetch_one(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    Ok(HttpResponse::Created().json(FilePublic::from(file)))
}

pub async fn get_file(
    pool: web::Data<PgPool>,
    storage: web::Data<StorageService>,
    path: web::Path<Uuid>,
) -> Result<HttpResponse, Error> {
    let file_id = path.into_inner();

    let file = sqlx::query_as!(
        File,
        "SELECT * FROM files WHERE id = $1",
        file_id
    )
    .fetch_optional(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
    .ok_or_else(|| actix_web::error::ErrorNotFound("File not found"))?;

    let file_data = storage
        .get_file(&file.file_path)
        .await
        .map_err(|e| actix_web::error::ErrorNotFound(e.to_string()))?;

    Ok(HttpResponse::Ok()
        .content_type(file.mime_type.as_str())
        .body(file_data))
}
