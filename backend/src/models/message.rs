use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use chrono::{DateTime, Utc};
use uuid::Uuid;

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Message {
    pub id: Uuid,
    pub chat_id: Uuid,
    pub sender_id: Uuid,
    pub content: Option<String>,
    pub message_type: Option<String>, // text, image, file, system
    pub file_id: Option<Uuid>,
    pub reply_to_id: Option<Uuid>,
    pub edited_at: Option<DateTime<Utc>>,
    pub created_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct MessageWithSender {
    pub id: Uuid,
    pub chat_id: Uuid,
    pub sender: crate::models::user::UserPublic,
    pub content: Option<String>,
    pub message_type: Option<String>,
    pub file: Option<crate::models::file::FilePublic>,
    pub reply_to_id: Option<Uuid>,
    pub edited_at: Option<DateTime<Utc>>,
    pub created_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Deserialize)]
pub struct SendMessageRequest {
    pub content: Option<String>,
    pub message_type: Option<String>,
    pub file_id: Option<Uuid>,
    pub reply_to_id: Option<Uuid>,
}

