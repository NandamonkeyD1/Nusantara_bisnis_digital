use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::models::{Tenant, WebsiteTemplate};

#[model]
pub struct Website {
    pub id: u64,
    pub tenant_id: u64,
    pub template_id: u64,
    #[default]
    pub is_published: bool,
    pub published_at: Option<Timestamp>,
    pub primary_color: Option<String>,
    pub secondary_color: Option<String>,
    #[default]
    pub font_family: String,
    #[default]
    pub default_theme_mode: String,
    pub hero_title: Option<String>,
    pub hero_subtitle: Option<String>,
    pub hero_image_path: Option<String>,
    pub hero_cta_label: Option<String>,
    pub hero_cta_url: Option<String>,
    pub banner_text: Option<String>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    pub og_image_path: Option<String>,
    #[default]
    pub seminar_enabled: bool,
    #[default]
    pub seminar_bubble_enabled: bool,
    #[default]
    pub seminar_bubble_label: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,

    #[belongs_to(foreign_key = "template_id")]
    pub template: BelongsTo<WebsiteTemplate>,
}

impl Website {
    pub fn resolved_primary_color(&self, template: &WebsiteTemplate) -> String {
        self.primary_color
            .clone()
            .filter(|color| !color.trim().is_empty())
            .unwrap_or_else(|| template.default_primary_color.clone())
    }

    pub fn resolved_secondary_color(&self, template: &WebsiteTemplate) -> String {
        self.secondary_color
            .clone()
            .filter(|color| !color.trim().is_empty())
            .unwrap_or_else(|| template.default_secondary_color.clone())
    }

    /// Mode bawaan situs tenant yang tersanitasi: `light`/`dark`
    /// memaksa mode awal, nilai lain (termasuk `auto`) mengikuti
    /// preferensi perangkat pengunjung. Toggle pengunjung di situs
    /// tenant selalu menang atas bawaan ini.
    pub fn resolved_theme_mode(&self) -> &'static str {
        match self.default_theme_mode.trim() {
            "light" => "light",
            "dark" => "dark",
            _ => "auto",
        }
    }
}

#[factory(Website)]
pub struct WebsiteFactory;

impl WebsiteFactory {
    fn definition(_fake: &mut Faker) -> impl IntoCreate<Website> {
        create!(Website {
            tenant: Tenant::factory(),
            template: WebsiteTemplate::factory(),
            font_family: "Inter".to_owned(),
        })
    }
}
