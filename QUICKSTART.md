# Быстрый старт

## Предварительные требования

- Rust 1.70+ (установите через [rustup](https://rustup.rs/))
- PostgreSQL 12+ (установите через [postgresql.org](https://www.postgresql.org/download/))
- Node.js 18+ и npm (установите через [nodejs.org](https://nodejs.org/))

## Шаг 1: Настройка базы данных

```bash
# Создайте базу данных
createdb yupmessager

# Или через psql:
psql -U postgres
CREATE DATABASE yupmessager;
\q
```

## Шаг 2: Настройка Backend

```bash
cd backend

# Создайте .env файл
cat > .env << EOF
DATABASE_URL=postgresql://postgres:password@localhost:5432/yupmessager
JWT_SECRET=your-secret-key-change-in-production
BIND_ADDRESS=127.0.0.1:8080
EOF

# Установите sqlx-cli для миграций
cargo install sqlx-cli --features postgres

# Запустите миграции
sqlx migrate run

# Запустите сервер
cargo run
```

Backend будет доступен на `http://localhost:8080`

## Шаг 3: Настройка Frontend

```bash
cd frontend

# Установите зависимости
npm install

# Создайте .env.local
cat > .env.local << EOF
NEXT_PUBLIC_API_URL=http://localhost:8080
EOF

# Запустите dev сервер
npm run dev
```

Frontend будет доступен на `http://localhost:3000`

## Шаг 4: Первый запуск

1. Откройте `http://localhost:3000`
2. Зарегистрируйте нового пользователя
3. Войдите в систему
4. Начните общаться!

## Тестирование API

```bash
# Регистрация
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "email": "test@example.com",
    "password": "password123",
    "display_name": "Test User"
  }'

# Вход
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

## Использование виджета

1. Скопируйте `widget/index.html` на ваш веб-сервер
2. Добавьте на ваш сайт:

```html
<script>
  window.YUPMESSAGER_API_URL = 'http://your-api-url:8080';
</script>
<script src="https://your-domain.com/widget/index.html"></script>
```

## Интеграция с AI

Для интеграции с AI (например, OpenAI, Anthropic и т.д.):

1. Добавьте обработчик в `backend/src/handlers/messages.rs`
2. При получении сообщения проверьте, нужно ли обработать его через AI
3. Отправьте запрос к AI API
4. Верните ответ как сообщение

Пример структуры:

```rust
// В handlers/messages.rs
pub async fn send_message_with_ai(...) {
    // ... существующий код ...
    
    // Если сообщение содержит триггер для AI
    if message.content.as_ref().map(|c| c.starts_with("/ai ")).unwrap_or(false) {
        let ai_response = call_ai_api(&message.content).await?;
        // Отправить ответ от AI
    }
}
```

## Проблемы?

- Убедитесь, что PostgreSQL запущен
- Проверьте переменные окружения
- Проверьте логи backend и frontend
- Убедитесь, что порты 8080 и 3000 свободны

