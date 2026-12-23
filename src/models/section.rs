use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Page, Tenant};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum SectionType {
    Hero,
    About,
    Services,
    Products,
    Portfolio,
    Gallery,
    Testimonials,
    Articles,
    Contact,
    Cta,
    Text,
    Stats,
}

impl SectionType {
    pub fn value(self) -> &'static str {
        match self {
            SectionType::Hero => "hero",
            SectionType::About => "about",
            SectionType::Services => "services",
            SectionType::Products => "products",
            SectionType::Portfolio => "portfolio",
            SectionType::Gallery => "gallery",
            SectionType::Testimonials => "testimonials",
            SectionType::Articles => "articles",
            SectionType::Contact => "contact",
            SectionType::Cta => "cta",
            SectionType::Text => "text",
            SectionType::Stats => "stats",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            SectionType::Hero => "Hero",
            SectionType::About => "Tentang",
            SectionType::Services => "Layanan",
            SectionType::Products => "Produk",
            SectionType::Portfolio => "Portofolio",
            SectionType::Gallery => "Galeri",
            SectionType::Testimonials => "Testimoni",
            SectionType::Articles => "Artikel",
            SectionType::Contact => "Kontak",
            SectionType::Cta => "Ajakan Bertindak",
            SectionType::Text => "Teks",
            SectionType::Stats => "Statistik",
        }
    }

    pub fn parse(value: &str) -> Self {
        match value {
            "hero" => SectionType::Hero,
            "about" => SectionType::About,
            "services" => SectionType::Services,
            "products" => SectionType::Products,
            "portfolio" => SectionType::Portfolio,
            "gallery" => SectionType::Gallery,
            "testimonials" => SectionType::Testimonials,
            "articles" => SectionType::Articles,
            "contact" => SectionType::Contact,
            "cta" => SectionType::Cta,
            "stats" => SectionType::Stats,
            _ => SectionType::Text,
        }
    }
}

#[model]
pub struct Section {
    pub id: u64,
    pub tenant_id: u64,
    pub page_id: u64,
    #[default]
    pub r#type: SectionType,
    pub title: Option<String>,
    pub subtitle: Option<String>,
    pub body: Option<String>,
    pub image_path: Option<String>,
    #[default]
    pub sort_order: i32,
    #[default]
    pub is_active: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,

    #[belongs_to]
    pub page: BelongsTo<Page>,
}

#[factory(Section)]
pub struct SectionFactory;

impl SectionFactory {
    fn definition(_fake: &mut Faker) -> impl IntoCreate<Section> {
        create!(Section {
            tenant: Tenant::factory(),
            page: Page::factory(),
            r#type: SectionType::Text,
            is_active: true,
        })
    }
}
