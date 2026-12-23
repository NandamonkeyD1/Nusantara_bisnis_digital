use laravel::model::{BelongsTo, model};
use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::models::Tenant;

#[model]
pub struct ContactMessage {
    pub id: u64,
    pub tenant_id: u64,
    pub name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub message: String,
    #[default]
    pub is_read: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,
}
