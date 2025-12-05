# YupMessager

Современный мессенджер с поддержкой чатов, групп, каналов, видеозвонков и виджетом для интеграции.

## Возможности

- ✅ Регистрация и аутентификация
- ✅ Личные чаты
- ✅ Группы и каналы
- ✅ Отправка сообщений в реальном времени (WebSocket)
- ✅ Статусы онлайн/офлайн
- ✅ Загрузка файлов и изображений (S3 или локальное хранилище)
- ✅ Поиск пользователей
- ✅ Добавление в контакты
- ✅ Профиль и аватар
- ✅ Видеозвонки через Jitsi
- ✅ Виджет для интеграции в любой сайт
- ✅ Архив сообщений на сервере
- ✅ Поддержка .env переменных окружения
- 🔄 Интеграция с AI (готово к расширению)

## Структура проекта

```
YupMessager/
├── backend/          # Rust backend (Actix-web)
├── frontend/         # Next.js frontend
└── widget/           # Embeddable widget
```

## Быстрый старт

### 1. Настройка Backend

```bash
cd backend

# Создайте .env файл (см. backend/ENV_SETUP.md)
cp .env.example .env
# Отредактируйте .env

# Установите зависимости и запустите миграции
cargo install sqlx-cli --features postgres
sqlx migrate run

# Запустите сервер
cargo run
```

### 2. Настройка Frontend

```bash
cd frontend

# Создайте .env.local файл
cat > .env.local << EOF
NEXT_PUBLIC_API_URL=http://localhost:8080
EOF

# Установите зависимости
npm install

# Запустите dev сервер
npm run dev
```

### 3. Откройте приложение

- Frontend: http://localhost:3000
- Backend API: http://localhost:8080

## Конфигурация

### Backend (.env)

См. `backend/ENV_SETUP.md` для полной документации по переменным окружения.

Основные переменные:
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Секретный ключ для JWT токенов
- `USE_S3` - Использовать S3 (true/false)
- `S3_BUCKET_NAME` - Имя S3 bucket
- `S3_REGION` - AWS регион
- `S3_ENDPOINT` - Кастомный endpoint (для MinIO)

### Frontend (.env.local)

- `NEXT_PUBLIC_API_URL` - URL backend API
- `NEXT_PUBLIC_WS_URL` - URL WebSocket (опционально)
- `NEXT_PUBLIC_JITSI_DOMAIN` - Jitsi домен (опционально)

## Хранение файлов

### Локальное хранилище (по умолчанию)

Установите `USE_S3=false` в `.env`. Файлы будут храниться в `./uploads/`.

### AWS S3

1. Создайте S3 bucket
2. Настройте IAM пользователя
3. Установите в `.env`:
   ```bash
   USE_S3=true
   AWS_ACCESS_KEY_ID=your-key
   AWS_SECRET_ACCESS_KEY=your-secret
   S3_BUCKET_NAME=your-bucket
   S3_REGION=us-east-1
   ```

### MinIO (локальный S3)

```bash
docker run -p 9000:9000 -p 9001:9001 \
  -e "MINIO_ROOT_USER=minioadmin" \
  -e "MINIO_ROOT_PASSWORD=minioadmin" \
  minio/minio server /data --console-address ":9001"
```

В `.env`:
```bash
USE_S3=true
AWS_ACCESS_KEY_ID=minioadmin
AWS_SECRET_ACCESS_KEY=minioadmin
S3_BUCKET_NAME=yupmessager-files
S3_REGION=us-east-1
S3_ENDPOINT=http://localhost:9000
```

## Copyright

Все права защищены. Разработано компанией MediaRise (mediarise.ru / mediarise.org), 2025.

## API Endpoints

### Аутентификация
- `POST /api/auth/register` - Регистрация
- `POST /api/auth/login` - Вход
- `GET /api/auth/me` - Текущий пользователь

### Пользователи
- `GET /api/users/search?q=query` - Поиск пользователей
- `GET /api/users/{id}` - Получить пользователя
- `PUT /api/users/{id}/profile` - Обновить профиль
- `POST /api/users/{id}/avatar` - Загрузить аватар

### Контакты
- `GET /api/contacts` - Список контактов
- `POST /api/contacts` - Добавить контакт
- `DELETE /api/contacts/{id}` - Удалить контакт

### Чаты
- `GET /api/chats` - Список чатов
- `POST /api/chats` - Создать чат
- `GET /api/chats/{id}` - Получить чат
- `GET /api/chats/{id}/messages` - Получить сообщения
- `POST /api/chats/{id}/messages` - Отправить сообщение

### Группы
- `POST /api/groups` - Создать группу
- `GET /api/groups/{id}` - Получить группу
- `PUT /api/groups/{id}` - Обновить группу

### Каналы
- `POST /api/channels` - Создать канал
- `GET /api/channels/{id}` - Получить канал
- `PUT /api/channels/{id}` - Обновить канал

### Файлы
- `POST /api/files/upload` - Загрузить файл
- `GET /api/files/{id}` - Получить файл

### WebSocket
- `WS /api/websocket/ws?token=...` - WebSocket соединение

## Виджет

Виджет можно интегрировать в любой сайт. См. `widget/README.md` для инструкций.

## Разработка

### Backend
- Rust 1.70+
- PostgreSQL 12+
- Actix-web для HTTP сервера
- SQLx для работы с БД
- AWS SDK для S3
- WebSocket для real-time сообщений

### Frontend
- Next.js 14
- TypeScript
- Tailwind CSS
- Shadcn UI компоненты
- Jitsi для видеозвонков

## Лицензия

MIT
