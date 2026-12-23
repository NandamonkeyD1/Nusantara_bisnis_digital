use laravel::model::{BelongsTo, HasMany, model};
use laravel::time::Timestamp;

use crate::models::Tenant;

#[model]
pub struct Seminar {
    pub id: u64,
    pub tenant_id: u64,
    pub title: String,
    pub description: Option<String>,
    pub location: Option<String>,
    pub starts_at: Timestamp,
    pub ends_at: Option<Timestamp>,
    pub quota: i32,
    #[default]
    pub is_open: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,

    #[has_many]
    pub registrations: HasMany<SeminarRegistration>,
}

impl Seminar {
    /// Pendaftaran masih menerima peserta: dibuka tenant dan belum mulai.
    pub fn accepts_registrations(&self) -> bool {
        self.is_open && self.starts_at > laravel::now().timestamp()
    }

    pub fn is_full(&self, registered_count: u64) -> bool {
        registered_count >= self.quota.max(0) as u64
    }

    pub fn remaining(&self, registered_count: u64) -> u64 {
        (self.quota.max(0) as u64).saturating_sub(registered_count)
    }
}

#[model]
pub struct SeminarRegistration {
    pub id: u64,
    pub tenant_id: u64,
    pub seminar_id: u64,
    pub name: String,
    pub business_name: String,
    pub address: String,
    pub whatsapp: String,
    pub email: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,

    #[belongs_to]
    pub seminar: BelongsTo<Seminar>,
}
