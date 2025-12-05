use actix_web::{web, HttpResponse, Error};
use actix::Addr;
use sqlx::PgPool;
use uuid::Uuid;

use crate::models::message::{Message, MessageWithSender, SendMessageRequest};
use crate::models::user::User;
use crate::models::file::File;
use crate::utils;
use crate::websocket::{ChatServer, BroadcastMessage};

pub async fn get_messages(
    pool: web::Data<PgPool>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
    query: web::Query<std::collections::HashMap<String, String>>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let chat_id = path.into_inner();

    // Check if user is member
    let member = sqlx::query!(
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

    let limit: i64 = query
        .get("limit")
        .and_then(|s| s.parse().ok())
        .unwrap_or(50);
    let offset: i64 = query
        .get("offset")
        .and_then(|s| s.parse().ok())
        .unwrap_or(0);

    let messages = sqlx::query_as!(
        Message,
        r#"
        SELECT * FROM messages 
        WHERE chat_id = $1 
        ORDER BY created_at ASC 
        LIMIT $2 OFFSET $3
        "#,
        chat_id,
        limit,
        offset
    )
    .fetch_all(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    // Get senders and files
    let mut messages_with_sender = Vec::new();
    for msg in messages {
        let sender = sqlx::query_as!(
            User,
            "SELECT * FROM users WHERE id = $1",
            msg.sender_id
        )
        .fetch_one(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

        let file = if let Some(file_id) = msg.file_id {
            sqlx::query_as!(
                File,
                "SELECT * FROM files WHERE id = $1",
                file_id
            )
            .fetch_optional(pool.get_ref())
            .await
            .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
            .map(|f| crate::models::file::FilePublic::from(f))
        } else {
            None
        };

        messages_with_sender.push(MessageWithSender {
            id: msg.id,
            chat_id: msg.chat_id,
            sender: crate::models::user::UserPublic::from(sender),
            content: msg.content,
            message_type: msg.message_type,
            file,
            reply_to_id: msg.reply_to_id,
            edited_at: msg.edited_at,
            created_at: msg.created_at,
        });
    }

    Ok(HttpResponse::Ok().json(messages_with_sender))
}

pub async fn send_message(
    pool: web::Data<PgPool>,
    server: web::Data<Addr<ChatServer>>,
    req: actix_web::HttpRequest,
    path: web::Path<Uuid>,
    body: web::Json<SendMessageRequest>,
) -> Result<HttpResponse, Error> {
    let user_id = utils::extract_user_id_from_request(&req)?;
    let chat_id = path.into_inner();

    // Check if user is member
    let member = sqlx::query!(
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

    let message = sqlx::query_as!(
        Message,
        r#"
        INSERT INTO messages (chat_id, sender_id, content, message_type, file_id, reply_to_id, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, NOW())
        RETURNING *
        "#,
        chat_id,
        user_id,
        body.content,
        body.message_type.as_ref().map(|s| s.as_str()),
        body.file_id,
        body.reply_to_id
    )
    .fetch_one(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    // Update chat updated_at
    sqlx::query!(
        "UPDATE chats SET updated_at = NOW() WHERE id = $1",
        chat_id
    )
    .execute(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    // Get sender and file for response
    let sender = sqlx::query_as!(
        User,
        "SELECT * FROM users WHERE id = $1",
        user_id
    )
    .fetch_one(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    let file = if let Some(file_id) = message.file_id {
        sqlx::query_as!(
            File,
            "SELECT * FROM files WHERE id = $1",
            file_id
        )
        .fetch_optional(pool.get_ref())
        .await
        .map_err(|e| actix_web::error::ErrorInternalServerError(e))?
        .map(|f| crate::models::file::FilePublic::from(f))
    } else {
        None
    };

    let message_with_sender = MessageWithSender {
        id: message.id,
        chat_id: message.chat_id,
        sender: crate::models::user::UserPublic::from(sender),
        content: message.content,
        message_type: message.message_type,
        file,
        reply_to_id: message.reply_to_id,
        edited_at: message.edited_at,
        created_at: message.created_at,
    };

    // Broadcast via WebSocket to all chat members
    let message_json = serde_json::to_string(&serde_json::json!({
        "type": "message",
        "data": message_with_sender
    })).unwrap_or_else(|_| "{}".to_string());
    
    // Get chat members and send to all
    let members = sqlx::query!(
        "SELECT user_id FROM chat_members WHERE chat_id = $1",
        chat_id
    )
    .fetch_all(pool.get_ref())
    .await
    .map_err(|e| actix_web::error::ErrorInternalServerError(e))?;

    let member_ids: Vec<Uuid> = members.iter().map(|m| m.user_id).collect();
    
    // Broadcast to all chat members via WebSocket
    server.do_send(BroadcastMessage {
        chat_id,
        message: message_json,
        sender_id: user_id,
        member_ids: member_ids.clone(),
    });

    Ok(HttpResponse::Created().json(message_with_sender))
}

