use laravel::model::model;
use laravel::prelude::*;
use laravel::time::Timestamp;

#[model]
pub struct PlatformSetting {
    pub id: u64,
    pub key: String,
    pub value: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
