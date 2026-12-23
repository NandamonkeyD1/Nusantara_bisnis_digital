use laravel::model::{BelongsTo, model};
use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::models::{Tenant, User};

#[model(table = "notifications")]
pub struct Notification {
    pub id: u64,
    pub tenant_id: Option<u64>,
    pub user_id: Option<u64>,
    pub r#type: String,
    pub title: String,
    pub body: Option<String>,
    pub link: Option<String>,
    #[default]
    pub is_read: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Option<Tenant>>,

    #[belongs_to]
    pub user: BelongsTo<Option<User>>,
}
