# Настройка переменных окружения

## Backend (.env)

Создайте файл `.env` в директории `backend/`:

```bash
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/yupmessager

# JWT Secret Key (используйте длинный случайный ключ для безопасности)
JWT_SECRET=ejwyc7J&et48f7dh3e8d7fe33hDJDejydsi8

# Server
BIND_ADDRESS=127.0.0.1:8080

# Storage Configuration
# Set USE_S3=true to use S3, false for local storage
USE_S3=false

# S3 Configuration (required if USE_S3=true)
# AWS credentials are loaded from:
# - Environment variables (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)
# - AWS credentials file (~/.aws/credentials)
# - IAM role (if running on EC2)
AWS_ACCESS_KEY_ID=your-access-key-id
AWS_SECRET_ACCESS_KEY=your-secret-access-key
S3_BUCKET_NAME=yupmessager-files
S3_REGION=us-east-1

# Optional: Custom S3 endpoint (for MinIO, LocalStack, etc.)
# S3_ENDPOINT=http://localhost:9000
```

## Frontend (.env.local)

Создайте файл `.env.local` в директории `frontend/`:

```bash
# API URL
NEXT_PUBLIC_API_URL=http://localhost:8080

# Optional: WebSocket URL (if different from API URL)
# NEXT_PUBLIC_WS_URL=ws://localhost:8080

# Optional: Jitsi domain (default: meet.jit.si)
# NEXT_PUBLIC_JITSI_DOMAIN=meet.jit.si
```

## Использование S3

### AWS S3

1. Создайте S3 bucket в AWS
2. Настройте IAM пользователя с правами на bucket
3. Установите переменные окружения:
   ```bash
   USE_S3=true
   AWS_ACCESS_KEY_ID=your-key
   AWS_SECRET_ACCESS_KEY=your-secret
   S3_BUCKET_NAME=your-bucket-name
   S3_REGION=us-east-1
   ```

### MinIO (локальный S3-совместимый сервер)

1. Запустите MinIO:
   ```bash
   docker run -p 9000:9000 -p 9001:9001 \
     -e "MINIO_ROOT_USER=minioadmin" \
     -e "MINIO_ROOT_PASSWORD=minioadmin" \
     minio/minio server /data --console-address ":9001"
   ```

2. Создайте bucket через консоль MinIO (http://localhost:9001)

3. Настройте переменные окружения:
   ```bash
   USE_S3=true
   AWS_ACCESS_KEY_ID=minioadmin
   AWS_SECRET_ACCESS_KEY=minioadmin
   S3_BUCKET_NAME=your-bucket-name
   S3_REGION=us-east-1
   S3_ENDPOINT=http://localhost:9000
   ```

## Локальное хранение (по умолчанию)

Если `USE_S3=false` или не установлено, файлы будут храниться локально в `./uploads/`.

