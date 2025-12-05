# Admin Guide / Гайд для админа / คู่มือแอดมิน / 管理员指南 / 管理者ガイド

## English
- Prerequisites: Rust toolchain, Node 18+, PostgreSQL, set `DATABASE_URL`, `JWT_SECRET`, optional `APP_ENV`, `LOG_FILE`.
- Apply migrations: `cd backend && sqlx migrate run` (or `cargo run --bin reset -- --force --seed` for full reset + demo data; seed is ignored when `APP_ENV=production`).
- Run backend: `cd backend && cargo run`.
- Run frontend: `cd frontend && yarn install && yarn dev` (uses `NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_WS_URL`).
- Make an admin: update any user `UPDATE users SET is_admin = TRUE WHERE email = 'you@example.com';`.
- Admin panel: open `/admin` in the frontend with the admin user’s token. Sections:
  - Users: list, ban/unban.
  - Chats: list, rename, archive/unarchive, view messages (read-only).
  - Stickers: manage packs and items.
  - System: health (CPU/RAM/load, DB pool), log tail.
  - Ads: create/edit/delete/toggle ads (placements: `chat_top`, `sidebar_bottom`; types: `text`, `banner`).
- Ads display: active `chat_top` ads appear above the chat header; `sidebar_bottom` ads show at the bottom of the left sidebar; rotates every 60s among active ads.
- Public ads API: `GET /api/ads?placement=chat_top|sidebar_bottom` (auth token required). Admin ads API under `/api/admin/ads`.

## Русский
- Требования: Rust, Node 18+, PostgreSQL, переменные `DATABASE_URL`, `JWT_SECRET`, опционально `APP_ENV`, `LOG_FILE`.
- Миграции: `cd backend && sqlx migrate run` (или `cargo run --bin reset -- --force --seed` — полный сброс + демо; `--seed` игнорируется в проде).
- Запуск бэка: `cd backend && cargo run`.
- Запуск фронта: `cd frontend && yarn install && yarn dev` (использует `NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_WS_URL`).
- Сделать админа: `UPDATE users SET is_admin = TRUE WHERE email = 'you@example.com';`.
- Панель `/admin` (нужен токен админа). Разделы: пользователи (бан/разбан), чаты (список/переименовать/архив/сообщения read-only), стикеры (пак/элементы), система (нагрузка, логи), реклама (создать/править/удалить/вкл/выкл; placement: `chat_top`, `sidebar_bottom`; type: `text`, `banner`).
- Отображение рекламы: `chat_top` над шапкой чата, `sidebar_bottom` внизу левого сайдбара, ротация каждые 60 секунд.
- Публичный API рекламы: `GET /api/ads?placement=...` (нужен токен). Админ API: `/api/admin/ads`.

## ภาษาไทย
- ต้องมี: Rust, Node 18+, PostgreSQL ตั้งค่า `DATABASE_URL`, `JWT_SECRET`, เสริม `APP_ENV`, `LOG_FILE`.
- รัน migration: `cd backend && sqlx migrate run` (หรือ `cargo run --bin reset -- --force --seed` สำหรับรีเซ็ต+seed demo; seed ถูกข้ามเมื่อ `APP_ENV=production`).
- รัน backend: `cd backend && cargo run`.
- รัน frontend: `cd frontend && yarn install && yarn dev` (`NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_WS_URL`).
- ตั้ง admin: `UPDATE users SET is_admin = TRUE WHERE email = 'you@example.com';`.
- แผง `/admin`: ผู้ใช้ (แบน/ปลดแบน), แชท (เปลี่ยนชื่อ/เก็บถาวร/ดูข้อความ), สติ๊กเกอร์, ระบบ (สถานะ/ล็อก), โฆษณา (สร้าง/แก้/ลบ/เปิด-ปิด; placement `chat_top`, `sidebar_bottom`; type `text`, `banner`).
- การแสดงโฆษณา: `chat_top` ด้านบนส่วนหัวแชท, `sidebar_bottom` ด้านล่างไซด์บาร์ซ้าย, สลับทุก 60 วิ.
- API โฆษณาสำหรับผู้ใช้: `GET /api/ads?placement=...` (ต้องมี token) และ admin API `/api/admin/ads`.

## 中文
- 前置条件：Rust、Node 18+、PostgreSQL，设置 `DATABASE_URL`、`JWT_SECRET`，可选 `APP_ENV`、`LOG_FILE`。
- 迁移：`cd backend && sqlx migrate run`（或 `cargo run --bin reset -- --force --seed` 全量重置+demo，生产忽略 seed）。
- 后端：`cd backend && cargo run`。
- 前端：`cd frontend && yarn install && yarn dev`（使用 `NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_WS_URL`）。
- 设为管理员：`UPDATE users SET is_admin = TRUE WHERE email = 'you@example.com';`。
- `/admin`：用户（封禁/解封）、聊天（重命名/归档/只读消息）、贴纸、系统（负载/日志）、广告（增删改查、开关；位置 `chat_top`、`sidebar_bottom`；类型 `text`、`banner`）。
- 广告展示：`chat_top` 在聊天顶部，`sidebar_bottom` 在左侧侧边栏底部，60 秒轮播。
- 广告接口：`GET /api/ads?placement=...`（需 token），管理接口 `/api/admin/ads`。

## 日本語
- 前提: Rust, Node 18+, PostgreSQL。`DATABASE_URL`, `JWT_SECRET` を設定。任意で `APP_ENV`, `LOG_FILE`。
- マイグレーション: `cd backend && sqlx migrate run`（または `cargo run --bin reset -- --force --seed` でリセット+デモ。prodではseed無効）。
- バックエンド: `cd backend && cargo run`。
- フロント: `cd frontend && yarn install && yarn dev`（`NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_WS_URL`）。
- 管理者付与: `UPDATE users SET is_admin = TRUE WHERE email = 'you@example.com';`。
- `/admin`: ユーザー(バン/解除)、チャット(リネーム/アーカイブ/メッセージ閲覧)、ステッカー、システム(ヘルス/ログ)、広告(作成/編集/削除/オンオフ; placement `chat_top` `sidebar_bottom`; type `text` `banner`)。
- 広告表示: `chat_top` はチャット上部、`sidebar_bottom` は左サイドバー下部、60秒ごとローテーション。
- 広告API: `GET /api/ads?placement=...`（トークン必須）、管理API `/api/admin/ads`。
