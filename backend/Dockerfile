# Multi-stage build for backend
FROM rust:1.76 AS backend-builder
WORKDIR /app

# Pre-cache dependencies
COPY backend/Cargo.toml backend/Cargo.lock ./
RUN mkdir src && echo "fn main() {}" > src/main.rs
ENV SQLX_OFFLINE=1
RUN cargo build --release || true

# Real sources
COPY backend/src ./src
COPY backend/migrations ./migrations
COPY backend/.env ./
ENV SQLX_OFFLINE=1
RUN cargo build --bin yupmessager-backend --release

FROM debian:bookworm-slim AS backend-runtime
RUN apt-get update && apt-get install -y ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=backend-builder /app/target/release/yupmessager-backend /usr/local/bin/yupmessager-backend
COPY --from=backend-builder /app/migrations ./migrations
ENV RUST_LOG=info
EXPOSE 8080
CMD ["/usr/local/bin/yupmessager-backend"]
