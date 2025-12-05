use anyhow::Result;
use bcrypt::{hash, DEFAULT_COST};
use chrono::Utc;
use sqlx::PgPool;

use crate::db;
use crate::models::{chat::Chat, user::User};

#[derive(Debug, Clone)]
pub struct ResetOutcome {
    pub env: String,
    pub seeded: bool,
    pub users_created: usize,
    pub chats_created: usize,
}

pub async fn reset_database(
    pool: &PgPool,
    seed_requested: bool,
    app_env: &str,
) -> Result<ResetOutcome> {
    let allow_seed = app_env.to_lowercase() != "production";
    let do_seed = seed_requested && allow_seed;

    sqlx::query("DROP SCHEMA IF EXISTS public CASCADE")
        .execute(pool)
        .await?;

    sqlx::query("CREATE SCHEMA public")
        .execute(pool)
        .await?;

    db::run_migrations(pool).await?;

    let (users, chats) = if do_seed {
        seed_demo(pool).await?
    } else {
        (Vec::new(), Vec::new())
    };

    Ok(ResetOutcome {
        env: app_env.to_string(),
        seeded: do_seed,
        users_created: users.len(),
        chats_created: chats.len(),
    })
}

async fn seed_demo(pool: &PgPool) -> Result<(Vec<User>, Vec<Chat>)> {
    let password_hash = hash("password123", DEFAULT_COST)?;

    let alice = sqlx::query_as!(
        User,
        r#"
        INSERT INTO users (username, email, password_hash, display_name, bio, status, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, 'online', NOW(), NOW())
        RETURNING id, username, email, password_hash, display_name, bio, avatar_path, status, banned_at, is_admin, last_seen, created_at, updated_at
        "#,
        "alice",
        "alice@example.com",
        password_hash,
        Some("Alice"),
        Some("Team lead")
    )
    .fetch_one(pool)
    .await?;

    let bob = sqlx::query_as!(
        User,
        r#"
        INSERT INTO users (username, email, password_hash, display_name, bio, status, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, 'online', NOW(), NOW())
        RETURNING id, username, email, password_hash, display_name, bio, avatar_path, status, banned_at, is_admin, last_seen, created_at, updated_at
        "#,
        "bob",
        "bob@example.com",
        alice.password_hash.clone(),
        Some("Bob"),
        Some("Engineer")
    )
    .fetch_one(pool)
    .await?;

    let carol = sqlx::query_as!(
        User,
        r#"
        INSERT INTO users (username, email, password_hash, display_name, bio, status, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, 'online', NOW(), NOW())
        RETURNING id, username, email, password_hash, display_name, bio, avatar_path, status, banned_at, is_admin, last_seen, created_at, updated_at
        "#,
        "carol",
        "carol@example.com",
        alice.password_hash.clone(),
        Some("Carol"),
        Some("Product")
    )
    .fetch_one(pool)
    .await?;

    let demo_chat = sqlx::query_as!(
        Chat,
        r#"
        INSERT INTO chats (chat_type, name, description, avatar_path, created_by, created_at, updated_at)
        VALUES ('group', $1, $2, NULL, $3, NOW(), NOW())
        RETURNING id, chat_type, name, description, avatar_path, archived, created_by, created_at, updated_at
        "#,
        Some("Demo room".to_string()),
        Some("Авто-созданный чат для теста".to_string()),
        alice.id
    )
    .fetch_one(pool)
    .await?;

    let member_ids = vec![alice.id, bob.id, carol.id];
    for member_id in &member_ids {
        sqlx::query!(
            r#"
            INSERT INTO chat_members (chat_id, user_id, role, joined_at)
            VALUES ($1, $2, 'member', NOW())
            "#,
            demo_chat.id,
            member_id
        )
        .execute(pool)
        .await?;
    }

    let messages = vec![
        ("Привет! Это демо-чат после сброса.", alice.id),
        ("Ура, все работает 🚀", bob.id),
        ("Я добавлю еще пару сообщений для истории.", carol.id),
    ];

    for (content, sender_id) in messages {
        sqlx::query!(
            r#"
            INSERT INTO messages (chat_id, sender_id, content, message_type, created_at)
            VALUES ($1, $2, $3, 'text', $4)
            "#,
            demo_chat.id,
            sender_id,
            content,
            Utc::now()
        )
        .execute(pool)
        .await?;
    }

    Ok((vec![alice, bob, carol], vec![demo_chat]))
}
