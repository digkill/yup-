use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct CreateChannelRequest {
    pub name: String,
    pub description: Option<String>,
    pub avatar_path: Option<String>,
    #[allow(dead_code)]
    pub is_public: bool,
}

#[derive(Debug, Deserialize)]
pub struct UpdateChannelRequest {
    pub name: Option<String>,
    pub description: Option<String>,
    pub avatar_path: Option<String>,
    #[allow(dead_code)]
    pub is_public: Option<bool>,
}

