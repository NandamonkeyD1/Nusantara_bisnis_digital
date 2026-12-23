use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::models::{
    Addon, AddonKind, Article, Gallery, Package, Page, Portfolio, Product, Section, Service, Subscription,
    SubscriptionStatus, TemplateTier, Tenant, TenantAddon, Testimonial, WebsiteTemplate,
};
use crate::services::settings;

/// Where a tenant stands right now, folded from subscription rows, the
/// clock, and platform settings. Handlers and the renderer gate on this,
/// never on raw stored status alone.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum AccessState {
    Trial {
        ends_at: Timestamp,
    },
    Active {
        ends_at: Timestamp,
    },
    /// Paid period over, public site still inside the grace window.
    Grace {
        grace_ends_at: Timestamp,
    },
    Expired,
    Suspended,
    Cancelled,
    None,
}

impl AccessState {
    pub fn label(&self) -> &'static str {
        match self {
            AccessState::Trial { .. } => "Trial",
            AccessState::Active { .. } => "Aktif",
            AccessState::Grace { .. } => "Masa Tenggang",
            AccessState::Expired => "Kedaluwarsa",
            AccessState::Suspended => "Ditangguhkan",
            AccessState::Cancelled => "Dibatalkan",
            AccessState::None => "Belum Berlangganan",
        }
    }

    pub fn value(&self) -> &'static str {
        match self {
            AccessState::Trial { .. } => "trial",
            AccessState::Active { .. } => "active",
            AccessState::Grace { .. } => "grace",
            AccessState::Expired => "expired",
            AccessState::Suspended => "suspended",
            AccessState::Cancelled => "cancelled",
            AccessState::None => "none",
        }
    }

    /// Editor access: content and appearance edits are allowed while the
    /// tenant is on trial or paid up. Billing stays reachable regardless.
    pub fn can_edit(&self) -> bool {
        matches!(self, AccessState::Trial { .. } | AccessState::Active { .. })
    }

    /// Public website availability, including the grace window.
    pub fn website_online(&self) -> bool {
        matches!(
            self,
            AccessState::Trial { .. } | AccessState::Active { .. } | AccessState::Grace { .. }
        )
    }

    pub fn ends_at(&self) -> Option<Timestamp> {
        match self {
            AccessState::Trial { ends_at } | AccessState::Active { ends_at } => Some(*ends_at),
            AccessState::Grace { grace_ends_at } => Some(*grace_ends_at),
            _ => None,
        }
    }
}

#[derive(Clone, Debug, Default)]
pub struct Quotas {
    pub pages: i32,
    pub services: i32,
    pub products: i32,
    pub portfolios: i32,
    pub galleries: i32,
    pub testimonials: i32,
    pub articles: i32,
    pub sections: i32,
}

impl Quotas {
    pub fn get(&self, key: &str) -> i32 {
        match key {
            "pages" => self.pages,
            "services" => self.services,
            "products" => self.products,
            "portfolios" => self.portfolios,
            "galleries" => self.galleries,
            "testimonials" => self.testimonials,
            "articles" => self.articles,
            "sections" => self.sections,
            _ => 0,
        }
    }

    fn add(&mut self, key: &str, amount: i32) {
        match key {
            "pages" => self.pages += amount,
            "services" => self.services += amount,
            "products" => self.products += amount,
            "portfolios" => self.portfolios += amount,
            "galleries" => self.galleries += amount,
            "testimonials" => self.testimonials += amount,
            "articles" => self.articles += amount,
            "sections" => self.sections += amount,
            _ => {}
        }
    }
}

#[derive(Clone, Debug, Default)]
pub struct Usage {
    pub pages: i32,
    pub services: i32,
    pub products: i32,
    pub portfolios: i32,
    pub galleries: i32,
    pub testimonials: i32,
    pub articles: i32,
    pub sections: i32,
}

impl Usage {
    pub fn get(&self, key: &str) -> i32 {
        match key {
            "pages" => self.pages,
            "services" => self.services,
            "products" => self.products,
            "portfolios" => self.portfolios,
            "galleries" => self.galleries,
            "testimonials" => self.testimonials,
            "articles" => self.articles,
            "sections" => self.sections,
            _ => 0,
        }
    }
}

pub struct Entitlement {
    pub state: AccessState,
    pub subscription: Option<Subscription>,
    pub package: Option<Package>,
    pub quotas: Quotas,
    pub usage: Usage,
    pub features: Vec<String>,
    pub template_tier: TemplateTier,
    pub active_addons: Vec<(TenantAddon, Addon)>,
}

impl Entitlement {
    pub fn has_feature(&self, key: &str) -> bool {
        self.features.iter().any(|feature| feature == key)
    }

    pub fn can_use_template(&self, template: &WebsiteTemplate) -> bool {
        template.tier <= self.template_tier
    }

    pub fn quota_left(&self, usage: &Usage, key: &str) -> i32 {
        (self.quotas.get(key) - usage.get(key)).max(0)
    }
}

/// The subscription that currently speaks for the tenant: the newest row
/// whose period covers now, else the newest row overall.
pub async fn current_subscription(tenant_id: u64) -> laravel::Result<Option<Subscription>> {
    let rows = Subscription::query()
        .filter(Subscription::tenant_id.eq(tenant_id))
        .order_by(Subscription::id.desc())
        .get()
        .await?;

    let now = laravel::now().timestamp();
    let covering = rows.iter().find(|row| {
        matches!(row.status, SubscriptionStatus::Trial | SubscriptionStatus::Active)
            && row.starts_at <= now
            && row.ends_at > now
    });

    Ok(match covering {
        Some(row) => Some(row.clone()),
        None => rows.into_iter().next(),
    })
}

pub async fn access_state(tenant: &Tenant) -> laravel::Result<AccessState> {
    if !tenant.is_active() {
        return Ok(match tenant.status {
            crate::models::TenantStatus::Suspended => AccessState::Suspended,
            _ => AccessState::Cancelled,
        });
    }

    let Some(subscription) = current_subscription(tenant.id).await? else {
        return Ok(AccessState::None);
    };

    let now = laravel::now().timestamp();
    Ok(match subscription.effective_status(now) {
        SubscriptionStatus::Trial => AccessState::Trial {
            ends_at: subscription.ends_at,
        },
        SubscriptionStatus::Active => AccessState::Active {
            ends_at: subscription.ends_at,
        },
        SubscriptionStatus::Expired => {
            let grace_ends_at = subscription.ends_at.plus(settings::grace_days().await?.days());
            if grace_ends_at > now {
                AccessState::Grace { grace_ends_at }
            } else {
                AccessState::Expired
            }
        }
        SubscriptionStatus::Suspended => AccessState::Suspended,
        SubscriptionStatus::Cancelled => AccessState::Cancelled,
        SubscriptionStatus::PendingPayment | SubscriptionStatus::WaitingVerification => AccessState::None,
    })
}

pub async fn entitlement(tenant: &Tenant) -> laravel::Result<Entitlement> {
    let state = access_state(tenant).await?;
    let subscription = current_subscription(tenant.id).await?;

    let package = match &subscription {
        Some(subscription) => {
            Package::query()
                .filter(Package::id.eq(subscription.package_id))
                .first()
                .await?
        }
        None => None,
    };

    let mut quotas = Quotas::default();
    let mut features: Vec<String> = Vec::new();
    let mut template_tier = TemplateTier::Standard;

    if let Some(package) = &package {
        quotas = Quotas {
            pages: package.max_pages,
            services: package.max_services,
            products: package.max_products,
            portfolios: package.max_portfolios,
            galleries: package.max_galleries,
            testimonials: package.max_testimonials,
            articles: package.max_articles,
            sections: package.max_sections,
        };
        let package_features = package.feature_set();
        for key in [
            "custom_color",
            "custom_font",
            "custom_domain",
            "per_page_seo",
            "open_graph",
            "sitemap",
            "page_slug",
            "redirects",
            "remove_branding",
            "priority_support",
            "custom_banner",
            "premium_hero",
        ] {
            if package_features.has(key) {
                features.push(key.to_owned());
            }
        }
        template_tier = TemplateTier::parse(&package_features.template_tier);
    }

    let now = laravel::now().timestamp();
    let tenant_addons = TenantAddon::query()
        .filter(TenantAddon::tenant_id.eq(tenant.id))
        .get()
        .await?;

    let mut active_addons = Vec::new();
    for tenant_addon in tenant_addons {
        if !tenant_addon.is_active_at(now) {
            continue;
        }
        let Some(addon) = Addon::query()
            .filter(Addon::id.eq(tenant_addon.addon_id))
            .first()
            .await?
        else {
            continue;
        };
        match addon.kind {
            AddonKind::Quota => {
                if let Some(key) = &addon.quota_key {
                    quotas.add(key, addon.quota_amount);
                }
            }
            AddonKind::Feature => {
                if let Some(key) = &addon.feature_key {
                    if key == "premium_template" {
                        template_tier = TemplateTier::Premium;
                    } else if !features.iter().any(|feature| feature == key) {
                        features.push(key.clone());
                    }
                }
            }
            AddonKind::OneTime => {}
        }
        active_addons.push((tenant_addon, addon));
    }

    let usage = usage(tenant.id).await?;

    Ok(Entitlement {
        state,
        subscription,
        package,
        quotas,
        usage,
        features,
        template_tier,
        active_addons,
    })
}

pub async fn usage(tenant_id: u64) -> laravel::Result<Usage> {
    Ok(Usage {
        // Kuota halaman menghitung halaman AKTIF saja (spek: halaman
        // on/off sesuai kuota); halaman nonaktif adalah draf bebas kuota.
        pages: Page::query()
            .filter(Page::tenant_id.eq(tenant_id) & Page::is_active.eq(true))
            .count()
            .await? as i32,
        services: Service::query()
            .filter(Service::tenant_id.eq(tenant_id))
            .count()
            .await? as i32,
        products: Product::query()
            .filter(Product::tenant_id.eq(tenant_id))
            .count()
            .await? as i32,
        portfolios: Portfolio::query()
            .filter(Portfolio::tenant_id.eq(tenant_id))
            .count()
            .await? as i32,
        galleries: Gallery::query()
            .filter(Gallery::tenant_id.eq(tenant_id))
            .count()
            .await? as i32,
        testimonials: Testimonial::query()
            .filter(Testimonial::tenant_id.eq(tenant_id))
            .count()
            .await? as i32,
        articles: Article::query()
            .filter(Article::tenant_id.eq(tenant_id))
            .count()
            .await? as i32,
        sections: Section::query()
            .filter(Section::tenant_id.eq(tenant_id))
            .count()
            .await? as i32,
    })
}

/// Guard used by every content-create handler: editor must be unlocked
/// and the quota for `key` must still have room. Returns an Indonesian
/// message ready to flash when blocked.
pub async fn guard_create(tenant: &Tenant, key: &str) -> laravel::Result<Result<Entitlement, String>> {
    let entitlement = entitlement(tenant).await?;

    if !entitlement.state.can_edit() {
        return Ok(Err(
            "Langganan Anda tidak aktif. Perpanjang paket untuk kembali mengedit konten.".to_owned(),
        ));
    }

    let usage = usage(tenant.id).await?;
    if entitlement.quota_left(&usage, key) <= 0 {
        return Ok(Err(format!(
            "Kuota {} sudah penuh ({} dari {}). Upgrade paket atau beli add-on untuk menambah kuota.",
            quota_label(key),
            usage.get(key),
            entitlement.quotas.get(key)
        )));
    }

    Ok(Ok(entitlement))
}

pub async fn guard_edit(tenant: &Tenant) -> laravel::Result<Result<Entitlement, String>> {
    let entitlement = entitlement(tenant).await?;
    if !entitlement.state.can_edit() {
        return Ok(Err(
            "Langganan Anda tidak aktif. Perpanjang paket untuk kembali mengedit.".to_owned(),
        ));
    }
    Ok(Ok(entitlement))
}

pub fn quota_label(key: &str) -> &'static str {
    match key {
        "pages" => "halaman",
        "services" => "layanan",
        "products" => "produk",
        "portfolios" => "portofolio",
        "galleries" => "foto galeri",
        "testimonials" => "testimoni",
        "articles" => "artikel",
        "sections" => "section",
        _ => "konten",
    }
}

pub fn format_rupiah(amount: u64) -> String {
    let digits = amount.to_string();
    let mut grouped = String::new();
    for (index, ch) in digits.chars().enumerate() {
        if index > 0 && (digits.len() - index) % 3 == 0 {
            grouped.push('.');
        }
        grouped.push(ch);
    }
    format!("Rp{grouped}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rupiah_grouping() {
        assert_eq!(format_rupiah(59_000), "Rp59.000");
        assert_eq!(format_rupiah(1_190_000), "Rp1.190.000");
        assert_eq!(format_rupiah(0), "Rp0");
    }
}
