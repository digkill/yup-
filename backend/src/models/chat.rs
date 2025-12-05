use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use chrono::{DateTime, Utc};
use uuid::Uuid;

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct Chat {
    pub id: Uuid,
    pub chat_type: String, // direct, group, channel
    pub name: Option<String>,
    pub description: Option<String>,
    pub avatar_path: Option<String>,
    pub created_by: Uuid,
    pub archived: Option<bool>,
    pub created_at: Option<DateTime<Utc>>,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize, Deserialize, FromRow)]
pub struct ChatMember {
    pub id: Uuid,
    pub chat_id: Uuid,
    pub user_id: Uuid,
    pub role: Option<String>, // member, admin, owner
    pub joined_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Deserialize)]
pub struct CreateChatRequest {
    pub chat_type: String,
    pub name: Option<String>,
    pub description: Option<String>,
    pub member_ids: Vec<Uuid>,
}
