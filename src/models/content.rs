use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::models::Tenant;

#[model]
pub struct Service {
    pub id: u64,
    pub tenant_id: u64,
    pub name: String,
    pub description: Option<String>,
    pub image_path: Option<String>,
    #[default]
    pub sort_order: i32,
    #[default]
    pub is_active: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,
}

#[factory(Service)]
pub struct ServiceFactory;

impl ServiceFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Service> {
        create!(Service {
            tenant: Tenant::factory(),
            name: fake.word(),
            is_active: true,
        })
    }
}

#[model]
pub struct Product {
    pub id: u64,
    pub tenant_id: u64,
    pub name: String,
    pub description: Option<String>,
    pub image_path: Option<String>,
    pub category: Option<String>,
    pub price_label: Option<String>,
    #[default]
    pub sort_order: i32,
    #[default]
    pub is_active: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,
}

#[factory(Product)]
pub struct ProductFactory;

impl ProductFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Product> {
        create!(Product {
            tenant: Tenant::factory(),
            name: fake.word(),
            is_active: true,
        })
    }
}

#[model]
pub struct Portfolio {
    pub id: u64,
    pub tenant_id: u64,
    pub name: String,
    pub description: Option<String>,
    pub image_path: Option<String>,
    pub category: Option<String>,
    #[default]
    pub sort_order: i32,
    #[default]
    pub is_active: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,
}

#[factory(Portfolio)]
pub struct PortfolioFactory;

impl PortfolioFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Portfolio> {
        create!(Portfolio {
            tenant: Tenant::factory(),
            name: fake.word(),
            is_active: true,
        })
    }
}

#[model(table = "galleries")]
pub struct Gallery {
    pub id: u64,
    pub tenant_id: u64,
    pub image_path: String,
    pub title: Option<String>,
    pub alt_text: Option<String>,
    #[default]
    pub sort_order: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,
}

#[factory(Gallery)]
pub struct GalleryFactory;

impl GalleryFactory {
    fn definition(_fake: &mut Faker) -> impl IntoCreate<Gallery> {
        create!(Gallery {
            tenant: Tenant::factory(),
            image_path: "tenants/gallery/test.jpg".to_owned(),
        })
    }
}

#[model]
pub struct Testimonial {
    pub id: u64,
    pub tenant_id: u64,
    pub name: String,
    pub comment: String,
    #[default]
    pub rating: u8,
    pub photo_path: Option<String>,
    #[default]
    pub is_published: bool,
    #[default]
    pub sort_order: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,
}

#[factory(Testimonial)]
pub struct TestimonialFactory;

impl TestimonialFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Testimonial> {
        create!(Testimonial {
            tenant: Tenant::factory(),
            name: fake.name(),
            comment: fake.sentence(),
            rating: 5,
            is_published: true,
        })
    }
}

#[model]
pub struct Article {
    pub id: u64,
    pub tenant_id: u64,
    pub title: String,
    pub slug: String,
    pub excerpt: Option<String>,
    pub body: Option<String>,
    pub image_path: Option<String>,
    #[default]
    pub is_published: bool,
    pub published_at: Option<Timestamp>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,
}

#[factory(Article)]
pub struct ArticleFactory;

impl ArticleFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Article> {
        let title = fake.sentence();
        create!(Article {
            tenant: Tenant::factory(),
            title: title.clone(),
            slug: crate::services::slug::slugify(&title),
            body: Some(fake.paragraph()),
            is_published: true,
            published_at: Some(laravel::now()),
        })
    }
}
