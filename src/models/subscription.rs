use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Package, Tenant};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum SubscriptionStatus {
    Trial,
    PendingPayment,
    WaitingVerification,
    Active,
    Expired,
    Suspended,
    Cancelled,
}

impl SubscriptionStatus {
    pub fn value(self) -> &'static str {
        match self {
            SubscriptionStatus::Trial => "trial",
            SubscriptionStatus::PendingPayment => "pending_payment",
            SubscriptionStatus::WaitingVerification => "waiting_verification",
            SubscriptionStatus::Active => "active",
            SubscriptionStatus::Expired => "expired",
            SubscriptionStatus::Suspended => "suspended",
            SubscriptionStatus::Cancelled => "cancelled",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            SubscriptionStatus::Trial => "Trial",
            SubscriptionStatus::PendingPayment => "Menunggu Pembayaran",
            SubscriptionStatus::WaitingVerification => "Menunggu Verifikasi",
            SubscriptionStatus::Active => "Aktif",
            SubscriptionStatus::Expired => "Kedaluwarsa",
            SubscriptionStatus::Suspended => "Ditangguhkan",
            SubscriptionStatus::Cancelled => "Dibatalkan",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum SubscriptionSource {
    Trial,
    Purchase,
    Migration,
    Manual,
}

impl SubscriptionSource {
    pub fn value(self) -> &'static str {
        match self {
            SubscriptionSource::Trial => "trial",
            SubscriptionSource::Purchase => "purchase",
            SubscriptionSource::Migration => "migration",
            SubscriptionSource::Manual => "manual",
        }
    }
}

#[model]
pub struct Subscription {
    pub id: u64,
    pub tenant_id: u64,
    pub package_id: u64,
    #[default]
    pub status: SubscriptionStatus,
    #[default]
    pub source: SubscriptionSource,
    #[default]
    pub period_months: i32,
    #[default]
    pub price_snapshot: u64,
    pub starts_at: Timestamp,
    pub ends_at: Timestamp,
    pub trial_ends_at: Option<Timestamp>,
    /// Sisa hari trial yang dikonversi menjadi kredit hari pada periode
    /// berbayar ini (0 untuk perpanjangan/upgrade berbayar biasa).
    #[default]
    pub trial_credit_days: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,

    #[belongs_to]
    pub package: BelongsTo<Package>,
}

impl Subscription {
    /// Stored status folded with the clock: a trial or active period that
    /// has run out reads as expired even before any job rewrites the row.
    pub fn effective_status(&self, now: Timestamp) -> SubscriptionStatus {
        match self.status {
            SubscriptionStatus::Trial | SubscriptionStatus::Active if self.ends_at <= now => {
                SubscriptionStatus::Expired
            }
            status => status,
        }
    }
}

#[factory(Subscription)]
pub struct SubscriptionFactory;

impl SubscriptionFactory {
    fn definition(_fake: &mut Faker) -> impl IntoCreate<Subscription> {
        let now = laravel::now();
        create!(Subscription {
            tenant: Tenant::factory(),
            package: Package::factory(),
            status: SubscriptionStatus::Trial,
            source: SubscriptionSource::Trial,
            starts_at: now.clone(),
            ends_at: now.clone().plus(7.days()),
            trial_ends_at: Some(now.plus(7.days())),
        })
    }
}
