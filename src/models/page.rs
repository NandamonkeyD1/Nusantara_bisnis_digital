use laravel::model::{BelongsTo, Faker, HasMany, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Section, Tenant, Website};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum PageType {
    Home,
    About,
    Services,
    Products,
    Portfolio,
    Gallery,
    Testimonials,
    Articles,
    Contact,
    Custom,
}

impl PageType {
    pub fn value(self) -> &'static str {
        match self {
            PageType::Home => "home",
            PageType::About => "about",
            PageType::Services => "services",
            PageType::Products => "products",
            PageType::Portfolio => "portfolio",
            PageType::Gallery => "gallery",
            PageType::Testimonials => "testimonials",
            PageType::Articles => "articles",
            PageType::Contact => "contact",
            PageType::Custom => "custom",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            PageType::Home => "Beranda",
            PageType::About => "Tentang Kami",
            PageType::Services => "Layanan",
            PageType::Products => "Produk",
            PageType::Portfolio => "Portofolio",
            PageType::Gallery => "Galeri",
            PageType::Testimonials => "Testimoni",
            PageType::Articles => "Artikel",
            PageType::Contact => "Kontak",
            PageType::Custom => "Halaman Kustom",
        }
    }

    pub fn default_slug(self) -> &'static str {
        match self {
            PageType::Home => "",
            PageType::About => "tentang-kami",
            PageType::Services => "layanan",
            PageType::Products => "produk",
            PageType::Portfolio => "portofolio",
            PageType::Gallery => "galeri",
            PageType::Testimonials => "testimoni",
            PageType::Articles => "artikel",
            PageType::Contact => "kontak",
            PageType::Custom => "halaman",
        }
    }

    pub fn parse(value: &str) -> Self {
        match value {
            "home" => PageType::Home,
            "about" => PageType::About,
            "services" => PageType::Services,
            "products" => PageType::Products,
            "portfolio" => PageType::Portfolio,
            "gallery" => PageType::Gallery,
            "testimonials" => PageType::Testimonials,
            "articles" => PageType::Articles,
            "contact" => PageType::Contact,
            _ => PageType::Custom,
        }
    }
}

#[model]
pub struct Page {
    pub id: u64,
    pub tenant_id: u64,
    pub website_id: u64,
    #[default]
    pub r#type: PageType,
    pub title: String,
    pub slug: String,
    #[default]
    pub sort_order: i32,
    #[default]
    pub is_active: bool,
    #[default]
    pub is_indexable: bool,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    pub og_title: Option<String>,
    pub og_description: Option<String>,
    pub body: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,

    #[belongs_to]
    pub website: BelongsTo<Website>,

    #[has_many]
    pub sections: HasMany<Section>,
}

impl Page {
    pub fn is_home(&self) -> bool {
        self.r#type == PageType::Home
    }

    pub fn path(&self, tenant_slug: &str) -> String {
        if self.slug.is_empty() {
            format!("/s/{tenant_slug}")
        } else {
            format!("/s/{tenant_slug}/{}", self.slug)
        }
    }
}

#[factory(Page)]
pub struct PageFactory;

impl PageFactory {
    fn definition(_fake: &mut Faker) -> impl IntoCreate<Page> {
        create!(Page {
            tenant: Tenant::factory(),
            website: Website::factory(),
            r#type: PageType::Custom,
            title: "Halaman".to_owned(),
            slug: "halaman".to_owned(),
            is_active: true,
            is_indexable: true,
        })
    }
}
