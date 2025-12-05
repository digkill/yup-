#[path = "../db/mod.rs"]
mod db;
#[path = "../maintenance.rs"]
mod maintenance;
#[path = "../models/mod.rs"]
mod models;

use maintenance::reset_database;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenv::dotenv().ok();
    env_logger::init_from_env(env_logger::Env::new().default_filter_or("info"));

    let args: Vec<String> = std::env::args().collect();
    let seed = args.iter().any(|a| a == "--seed");
    let force = args.iter().any(|a| a == "--force");

    if !force {
        eprintln!("Добавьте флаг --force чтобы подтвердить сброс. Опционально --seed для демо-данных (игнорируется в production).");
        std::process::exit(1);
    }

    let database_url = std::env::var("DATABASE_URL")?;
    let app_env = std::env::var("APP_ENV").unwrap_or_else(|_| "development".to_string());

    let pool = db::create_pool(&database_url).await?;
    let outcome = reset_database(&pool, seed, &app_env).await?;

    println!(
        "Reset complete: env={}, seeded={}, users_created={}, chats_created={}",
        outcome.env, outcome.seeded, outcome.users_created, outcome.chats_created
    );

    Ok(())
}
