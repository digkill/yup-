use aws_sdk_s3::{Client, Error as S3Error, primitives::ByteStream};
use aws_config::BehaviorVersion;
use std::env;
use uuid::Uuid;
use std::sync::Arc;
use std::fmt;

#[derive(Clone)]
pub struct StorageConfig {
    pub use_s3: bool,
    pub bucket_name: String,
    pub region: String,
    pub endpoint: Option<String>,
}

impl StorageConfig {
    pub fn from_env() -> Self {
        let normalize = |val: Option<String>, default: &str| {
            val
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| default.to_string())
        };

        let use_s3 = env::var("USE_S3")
            .unwrap_or_else(|_| "false".to_string())
            .parse::<bool>()
            .unwrap_or(false);

        StorageConfig {
            use_s3,
            bucket_name: normalize(env::var("S3_BUCKET_NAME").ok(), "yupmessager-files"),
            region: normalize(env::var("S3_REGION").ok(), "us-east-1"),
            endpoint: env::var("S3_ENDPOINT").ok().filter(|s| !s.trim().is_empty()),
        }
    }
}

#[derive(Debug)]
pub enum StorageError {
    S3Error(String),
    IoError(String),
}

impl fmt::Display for StorageError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            StorageError::S3Error(msg) => write!(f, "S3 error: {}", msg),
            StorageError::IoError(msg) => write!(f, "IO error: {}", msg),
        }
    }
}

impl std::error::Error for StorageError {}

impl From<S3Error> for StorageError {
    fn from(err: S3Error) -> Self {
        StorageError::S3Error(err.to_string())
    }
}

impl From<std::io::Error> for StorageError {
    fn from(err: std::io::Error) -> Self {
        StorageError::IoError(err.to_string())
    }
}

#[derive(Clone)]
pub struct StorageService {
    config: StorageConfig,
    s3_client: Option<Arc<Client>>,
}

impl StorageService {
    pub async fn new() -> Result<Self, StorageError> {
        let config = StorageConfig::from_env();
        let s3_client = if config.use_s3 {
            let shared_config = aws_config::defaults(BehaviorVersion::latest())
                .region(aws_sdk_s3::config::Region::new(config.region.clone()))
                .load()
                .await;

            let mut s3_config = aws_sdk_s3::config::Builder::from(&shared_config)
                .behavior_version(BehaviorVersion::latest());

            // Если указан кастомный endpoint (для MinIO, LocalStack и т.д.)
            if let Some(endpoint) = &config.endpoint {
                s3_config = s3_config
                    .endpoint_url(endpoint)
                    .force_path_style(true);
            }

            Some(Arc::new(Client::from_conf(s3_config.build())))
        } else {
            None
        };

        Ok(StorageService {
            config,
            s3_client,
        })
    }

    pub async fn upload_file(
        &self,
        file_id: Uuid,
        file_data: &[u8],
        content_type: &str,
    ) -> Result<String, StorageError> {
        if self.config.use_s3 {
            let key = format!("files/{}", file_id);
            
            self.s3_client
                .as_ref()
                .ok_or_else(|| StorageError::S3Error("S3 client not initialized".to_string()))?
                .put_object()
                .bucket(&self.config.bucket_name)
                .key(&key)
                .content_type(content_type)
                .body(ByteStream::from(file_data.to_vec()))
                .send()
                .await
                .map_err(|e| StorageError::S3Error(e.to_string()))?;

            // Возвращаем S3 URL или key для использования в БД
            if let Some(endpoint) = &self.config.endpoint {
                Ok(format!("{}/{}/{}", endpoint, self.config.bucket_name, key))
            } else {
                Ok(format!("s3://{}/{}", self.config.bucket_name, key))
            }
        } else {
            // Локальное хранение
            let file_path = format!("./uploads/files/{}", file_id);
            std::fs::create_dir_all("./uploads/files")?;
            std::fs::write(&file_path, file_data)?;
            Ok(file_path)
        }
    }

    pub async fn get_file(&self, file_path: &str) -> Result<Vec<u8>, StorageError> {
        if self.config.use_s3 {
            // Извлекаем bucket и key из пути
            let key = if file_path.starts_with("s3://") {
                file_path.strip_prefix("s3://")
                    .and_then(|s| s.splitn(2, '/').nth(1))
                    .ok_or_else(|| StorageError::S3Error("Invalid S3 path format".to_string()))?
            } else if file_path.contains("/") {
                // Если это endpoint URL, извлекаем key
                file_path.split('/').last().unwrap_or(file_path)
            } else {
                file_path
            };

            let response = self
                .s3_client
                .as_ref()
                .ok_or_else(|| StorageError::S3Error("S3 client not initialized".to_string()))?
                .get_object()
                .bucket(&self.config.bucket_name)
                .key(key)
                .send()
                .await
                .map_err(|e| StorageError::S3Error(e.to_string()))?;

            let bytes = response.body.collect().await
                .map_err(|e| StorageError::S3Error(format!("Failed to read S3 object: {}", e)))?;

            Ok(bytes.to_vec())
        } else {
            // Локальное чтение
            Ok(std::fs::read(file_path)?)
        }
    }

    #[allow(dead_code)]
    pub async fn delete_file(&self, file_path: &str) -> Result<(), StorageError> {
        if self.config.use_s3 {
            let key = if file_path.starts_with("s3://") {
                file_path.strip_prefix("s3://")
                    .and_then(|s| s.splitn(2, '/').nth(1))
                    .ok_or_else(|| StorageError::S3Error("Invalid S3 path format".to_string()))?
            } else if file_path.contains("/") {
                file_path.split('/').last().unwrap_or(file_path)
            } else {
                file_path
            };

            self.s3_client
                .as_ref()
                .ok_or_else(|| StorageError::S3Error("S3 client not initialized".to_string()))?
                .delete_object()
                .bucket(&self.config.bucket_name)
                .key(key)
                .send()
                .await
                .map_err(|e| StorageError::S3Error(e.to_string()))?;

            Ok(())
        } else {
            // Локальное удаление
            std::fs::remove_file(file_path)?;
            Ok(())
        }
    }
}
