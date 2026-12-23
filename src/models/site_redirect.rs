use laravel::model::{BelongsTo, model};
use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::models::Tenant;

#[model(table = "redirects")]
pub struct SiteRedirect {
    pub id: u64,
    pub tenant_id: u64,
    pub from_path: String,
    pub to_path: String,
    #[default]
    pub status_code: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,
}
