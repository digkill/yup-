use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use chrono::{DateTime, Utc};
use uuid::Uuid;

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct File {
    pub id: Uuid,
    pub user_id: Uuid,
    pub filename: String,
    pub original_filename: String,
    pub file_path: String,
    pub mime_type: String,
    pub file_size: i64,
    pub created_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct FilePublic {
    pub id: Uuid,
    pub filename: String,
    pub original_filename: String,
    pub mime_type: String,
    pub file_size: i64,
    pub created_at: Option<DateTime<Utc>>,
}

impl From<File> for FilePublic {
    fn from(file: File) -> Self {
        FilePublic {
            id: file.id,
            filename: file.filename,
            original_filename: file.original_filename,
            mime_type: file.mime_type,
            file_size: file.file_size,
            created_at: file.created_at,
        }
    }
}

