# Быстрый старт

## Предварительные требования
- PostgreSQL 12+
- Rust 1.76+ (rustup)
- Node.js 18+ и Yarn

## Переменные окружения
- Backend: `DATABASE_URL`, `JWT_SECRET`, опционально `APP_ENV`, `USE_S3` и реквизиты S3.
- Frontend: `NEXT_PUBLIC_API_URL` (например `http://localhost:8080`), `NEXT_PUBLIC_WS_URL` (например `ws://localhost:8080`).

## Шаг 1: База данных
```bash
createdb yupmessager
# или через psql:
# psql -U postgres -c 'CREATE DATABASE yupmessager;'
```

## Шаг 2: Backend
```bash
cd backend
cat > .env << 'EOF'
DATABASE_URL=postgresql://postgres:password@localhost:5432/yupmessager
JWT_SECRET=your-secret-key
BIND_ADDRESS=127.0.0.1:8080
APP_ENV=development
EOF

cargo install sqlx-cli --features postgres
sqlx migrate run
cargo run --bin yupmessager-backend
```

## Шаг 3: Frontend
```bash
cd frontend
yarn install
cat > .env.local << 'EOF'
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_WS_URL=ws://localhost:8080
EOF
yarn dev
```

## CLI reset (сброс БД)
```bash
cd backend
cargo run --bin reset -- --force --seed   # seed игнорируется при APP_ENV=production
```

## Docker
```bash
# dev
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
# staging
docker compose -f docker-compose.yml -f docker-compose.stage.yml up --build
# prod
docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build
```

## Админка
- Сделайте пользователя админом: `UPDATE users SET is_admin = TRUE WHERE email='you@example.com';`
- Откройте `/admin` на фронте (нужен админ-токен).

## Виджет
- Файлы в `/widget`. Подключение кнопкой:
```html
<script>
  window.YUPMESSAGER_API_URL = 'https://api.yourdomain.com';
</script>
<script src="https://yourdomain.com/widget/embed.js" async></script>
```
Либо iframe: `<iframe src=".../widget/index.html?api=https://api.yourdomain.com" ...></iframe>`.

## Полезно
- Порты: backend 8080, frontend 3000.
- Если sqlx жалуется на доступ к БД при сборке, используйте `SQLX_OFFLINE=1 cargo build --bin yupmessager-backend` (при наличии sqlx-data.json) либо укажите валидный `DATABASE_URL`.
