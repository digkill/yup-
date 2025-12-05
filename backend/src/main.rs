mod api;
mod db;
mod models;
mod websocket;
mod utils;
mod handlers;
mod storage;
mod maintenance;

use actix_web::{web, App, HttpServer, middleware::Logger};
use actix_cors::Cors;
use actix::Actor;
use std::env;

#[actix_web::main]
async fn main() -> std::io::Result<()> {
    dotenv::dotenv().ok();
    env_logger::init_from_env(env_logger::Env::new().default_filter_or("debug"));

    let database_url = env::var("DATABASE_URL")
        .expect("DATABASE_URL must be set");
    
    let pool = db::create_pool(&database_url).await
        .expect("Failed to create database pool");

    // Initialize storage service (S3 or local)
    let storage = storage::StorageService::new().await
        .expect("Failed to initialize storage service");

    // Create WebSocket server
    let chat_server = websocket::ChatServer::default().start();

    let bind_address = env::var("BIND_ADDRESS")
        .unwrap_or_else(|_| "127.0.0.1:8080".to_string());

    println!("Server starting on {}", bind_address);

    HttpServer::new(move || {
        let cors = Cors::default()
            .allow_any_origin()
            .allow_any_method()
            .allow_any_header()
            .supports_credentials()
            .max_age(3600);

        App::new()
            .app_data(web::Data::new(pool.clone()))
            .app_data(web::Data::new(chat_server.clone()))
            .app_data(web::Data::new(storage.clone()))
            .wrap(cors)
            .wrap(Logger::default())
            .service(
                web::scope("/api")
                    .route("/health", web::get().to(api::health))
                    .service(
                        web::scope("/auth")
                            .route("/register", web::post().to(handlers::auth::register))
                            .route("/login", web::post().to(handlers::auth::login))
                            .route("/me", web::get().to(handlers::auth::get_me))
                    )
                    .service(
                        web::scope("/users")
                            .route("/search", web::get().to(handlers::users::search_users))
                            .route("/{id}", web::get().to(handlers::users::get_user))
                            .route("/{id}/avatar", web::get().to(handlers::users::get_avatar))
                            .route("/{id}/avatar", web::post().to(handlers::users::upload_avatar))
                            .route("/{id}/profile", web::put().to(handlers::users::update_profile))
                    )
                    .service(
                        web::scope("/contacts")
                            .route("", web::get().to(handlers::contacts::get_contacts))
                            .route("", web::post().to(handlers::contacts::add_contact))
                            .route("/{id}", web::delete().to(handlers::contacts::remove_contact))
                    )
                    .service(
                        web::scope("/chats")
                            .route("", web::get().to(handlers::chats::get_chats))
                            .route("", web::post().to(handlers::chats::create_chat))
                            .route("/{id}", web::get().to(handlers::chats::get_chat))
                            .route("/{id}/messages", web::get().to(handlers::messages::get_messages))
                            .route("/{id}/messages", web::post().to(handlers::messages::send_message))
                            .route("/{id}/members", web::get().to(handlers::chats::get_members))
                            .route("/{id}/members", web::post().to(handlers::chats::add_member))
                    )
                    .service(
                        web::scope("/groups")
                            .route("", web::post().to(handlers::groups::create_group))
                            .route("/{id}", web::get().to(handlers::groups::get_group))
                            .route("/{id}", web::put().to(handlers::groups::update_group))
                            .route("/{id}", web::delete().to(handlers::groups::delete_group))
                            .route("/{id}/members", web::get().to(handlers::groups::get_members))
                            .route("/{id}/members", web::post().to(handlers::groups::add_member))
                            .route("/{id}/members/{user_id}", web::delete().to(handlers::groups::remove_member))
                    )
                    .service(
                        web::scope("/channels")
                            .route("", web::post().to(handlers::channels::create_channel))
                            .route("/{id}", web::get().to(handlers::channels::get_channel))
                            .route("/{id}", web::put().to(handlers::channels::update_channel))
                            .route("/{id}", web::delete().to(handlers::channels::delete_channel))
                            .route("/{id}/messages", web::get().to(handlers::messages::get_messages))
                            .route("/{id}/messages", web::post().to(handlers::messages::send_message))
                    )
                    .service(
                        web::scope("/files")
                            .route("/upload", web::post().to(handlers::files::upload_file))
                            .route("/{id}", web::get().to(handlers::files::get_file))
                    )
                    .service(
                        web::scope("/websocket")
                            .route("/ws", web::get().to(websocket::websocket_handler))
                    )
                    .service(
                        web::scope("/admin")
                            .route("/reset", web::post().to(handlers::admin::reset))
                            .route("/users", web::get().to(handlers::admin::list_users))
                            .route("/users/{id}/ban", web::post().to(handlers::admin::ban_user))
                            .route("/users/{id}/unban", web::post().to(handlers::admin::unban_user))
                            .route("/chats", web::get().to(handlers::admin::list_chats))
                            .route("/chats/{id}/rename", web::put().to(handlers::admin::rename_chat))
                            .route("/chats/{id}/archive", web::post().to(handlers::admin::archive_chat))
                            .route("/chats/{id}/unarchive", web::post().to(handlers::admin::unarchive_chat))
                            .route("/chats/{id}/messages", web::get().to(handlers::admin::get_chat_messages))
                            .route("/stickers/packs", web::get().to(handlers::admin::list_packs))
                            .route("/stickers/packs", web::post().to(handlers::admin::create_pack))
                            .route("/stickers/packs/{id}", web::put().to(handlers::admin::update_pack))
                            .route("/stickers/packs/{id}", web::delete().to(handlers::admin::delete_pack))
                            .route("/stickers/packs/{id}/items", web::get().to(handlers::admin::list_stickers))
                            .route("/stickers/packs/{id}/items", web::post().to(handlers::admin::create_sticker))
                            .route("/stickers/items/{id}", web::put().to(handlers::admin::update_sticker))
                            .route("/stickers/items/{id}", web::delete().to(handlers::admin::delete_sticker))
                            .route("/ads", web::get().to(handlers::admin::list_ads))
                            .route("/ads", web::post().to(handlers::admin::create_ad))
                            .route("/ads/{id}", web::put().to(handlers::admin::update_ad))
                            .route("/ads/{id}", web::delete().to(handlers::admin::delete_ad))
                            .route("/ads/{id}/toggle", web::post().to(handlers::admin::toggle_ad))
                            .route("/system/health", web::get().to(handlers::admin::system_health))
                            .route("/system/logs", web::get().to(handlers::admin::system_logs))
                    )
                    .service(
                        web::scope("/ads")
                            .route("", web::get().to(handlers::ads::list_active))
                    )
            )
            .service(actix_files::Files::new("/uploads", "./uploads"))
    })
    .bind(&bind_address)?
    .run()
    .await
}
