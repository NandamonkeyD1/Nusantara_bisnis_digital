use laravel::db::Json;
use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

/// Package feature switches, stored as JSON so Super Admin edits them
/// without code changes. Every flag defaults to off.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct PackageFeatures {
    #[serde(default)]
    pub custom_color: bool,
    #[serde(default)]
    pub custom_font: bool,
    #[serde(default)]
    pub custom_domain: bool,
    #[serde(default)]
    pub per_page_seo: bool,
    #[serde(default)]
    pub open_graph: bool,
    #[serde(default)]
    pub sitemap: bool,
    #[serde(default)]
    pub page_slug: bool,
    #[serde(default)]
    pub redirects: bool,
    #[serde(default)]
    pub remove_branding: bool,
    #[serde(default)]
    pub priority_support: bool,
    #[serde(default)]
    pub custom_banner: bool,
    #[serde(default)]
    pub premium_hero: bool,
    /// Highest template tier included: "standard" | "business" | "premium".
    #[serde(default = "default_template_tier")]
    pub template_tier: String,
}

fn default_template_tier() -> String {
    "standard".to_owned()
}

impl PackageFeatures {
    pub fn starter() -> Self {
        Self {
            template_tier: "standard".to_owned(),
            ..Self::default()
        }
    }

    pub fn business() -> Self {
        Self {
            custom_color: true,
            custom_font: true,
            custom_domain: true,
            per_page_seo: true,
            open_graph: true,
            sitemap: true,
            page_slug: true,
            redirects: false,
            remove_branding: false,
            priority_support: false,
            custom_banner: true,
            premium_hero: true,
            template_tier: "business".to_owned(),
        }
    }

    pub fn professional() -> Self {
        Self {
            custom_color: true,
            custom_font: true,
            custom_domain: true,
            per_page_seo: true,
            open_graph: true,
            sitemap: true,
            page_slug: true,
            redirects: true,
            remove_branding: true,
            priority_support: true,
            custom_banner: true,
            premium_hero: true,
            template_tier: "premium".to_owned(),
        }
    }

    pub fn has(&self, key: &str) -> bool {
        match key {
            "custom_color" => self.custom_color,
            "custom_font" => self.custom_font,
            "custom_domain" => self.custom_domain,
            "per_page_seo" => self.per_page_seo,
            "open_graph" => self.open_graph,
            "sitemap" => self.sitemap,
            "page_slug" => self.page_slug,
            "redirects" => self.redirects,
            "remove_branding" => self.remove_branding,
            "priority_support" => self.priority_support,
            "custom_banner" => self.custom_banner,
            "premium_hero" => self.premium_hero,
            _ => false,
        }
    }
}

#[model]
pub struct Package {
    pub id: u64,
    pub slug: String,
    pub name: String,
    pub tagline: Option<String>,
    #[default]
    pub price_1m: u64,
    #[default]
    pub price_3m: u64,
    #[default]
    pub price_6m: u64,
    #[default]
    pub price_12m: u64,
    #[default]
    pub max_pages: i32,
    #[default]
    pub max_services: i32,
    #[default]
    pub max_products: i32,
    #[default]
    pub max_portfolios: i32,
    #[default]
    pub max_galleries: i32,
    #[default]
    pub max_testimonials: i32,
    #[default]
    pub max_articles: i32,
    #[default]
    pub max_sections: i32,
    pub features: Option<Json<PackageFeatures>>,
    #[default]
    pub is_active: bool,
    #[default]
    pub sort_order: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Package {
    pub fn price_for(&self, period_months: i32) -> Option<u64> {
        match period_months {
            1 => Some(self.price_1m),
            3 => Some(self.price_3m),
            6 => Some(self.price_6m),
            12 => Some(self.price_12m),
            _ => None,
        }
    }

    pub fn feature_set(&self) -> PackageFeatures {
        self.features
            .as_ref()
            .map(|features| features.0.clone())
            .unwrap_or_default()
    }

    pub fn quota(&self, key: &str) -> i32 {
        match key {
            "pages" => self.max_pages,
            "services" => self.max_services,
            "products" => self.max_products,
            "portfolios" => self.max_portfolios,
            "galleries" => self.max_galleries,
            "testimonials" => self.max_testimonials,
            "articles" => self.max_articles,
            "sections" => self.max_sections,
            _ => 0,
        }
    }
}

#[factory(Package)]
pub struct PackageFactory;

impl PackageFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Package> {
        let name = fake.word();
        create!(Package {
            slug: crate::services::slug::slugify(&name),
            name,
            price_1m: 59_000,
            price_3m: 159_000,
            price_6m: 299_000,
            price_12m: 590_000,
            max_pages: 5,
            max_services: 5,
            max_products: 5,
            max_portfolios: 5,
            max_galleries: 10,
            max_testimonials: 5,
            max_articles: 0,
            max_sections: 8,
            features: Json(PackageFeatures::starter()),
            is_active: true,
        })
    }
}
