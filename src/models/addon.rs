use laravel::db::Json;
use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::Tenant;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum AddonCategory {
    Content,
    Design,
    Domain,
    Seo,
}

impl AddonCategory {
    pub fn value(self) -> &'static str {
        match self {
            AddonCategory::Content => "content",
            AddonCategory::Design => "design",
            AddonCategory::Domain => "domain",
            AddonCategory::Seo => "seo",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            AddonCategory::Content => "Konten",
            AddonCategory::Design => "Desain",
            AddonCategory::Domain => "Domain & Integrasi",
            AddonCategory::Seo => "SEO",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum AddonKind {
    Quota,
    Feature,
    OneTime,
}

impl AddonKind {
    pub fn value(self) -> &'static str {
        match self {
            AddonKind::Quota => "quota",
            AddonKind::Feature => "feature",
            AddonKind::OneTime => "one_time",
        }
    }
}

#[model]
pub struct Addon {
    pub id: u64,
    pub slug: String,
    pub name: String,
    pub description: Option<String>,
    #[default]
    pub category: AddonCategory,
    #[default]
    pub kind: AddonKind,
    pub quota_key: Option<String>,
    #[default]
    pub quota_amount: i32,
    pub feature_key: Option<String>,
    pub compatible_package_slugs: Option<Json<Vec<String>>>,
    pub price_monthly: Option<u64>,
    pub price_yearly: Option<u64>,
    pub price_one_time: Option<u64>,
    #[default]
    pub is_active: bool,
    #[default]
    pub is_sellable: bool,
    #[default]
    pub sort_order: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Addon {
    pub fn price_for(&self, period_months: i32) -> Option<u64> {
        match period_months {
            0 => self.price_one_time,
            1 => self.price_monthly,
            12 => self.price_yearly,
            _ => None,
        }
    }

    pub fn is_compatible_with(&self, package_slug: &str) -> bool {
        match &self.compatible_package_slugs {
            None => true,
            Some(slugs) => slugs.0.is_empty() || slugs.0.iter().any(|slug| slug == package_slug),
        }
    }
}

#[model]
pub struct TenantAddon {
    pub id: u64,
    pub tenant_id: u64,
    pub addon_id: u64,
    pub invoice_item_id: Option<u64>,
    #[default]
    pub period_months: i32,
    pub starts_at: Timestamp,
    pub ends_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,

    #[belongs_to]
    pub addon: BelongsTo<Addon>,
}

impl TenantAddon {
    pub fn is_active_at(&self, now: Timestamp) -> bool {
        self.starts_at <= now && self.ends_at.map(|ends| ends > now).unwrap_or(true)
    }
}

#[factory(Addon)]
pub struct AddonFactory;

impl AddonFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Addon> {
        let name = fake.word();
        create!(Addon {
            slug: crate::services::slug::slugify(&name),
            name,
            category: AddonCategory::Content,
            kind: AddonKind::Quota,
            quota_key: Some("services".to_owned()),
            quota_amount: 10,
            price_monthly: Some(10_000),
            price_yearly: Some(100_000),
            is_active: true,
            is_sellable: true,
        })
    }
}
