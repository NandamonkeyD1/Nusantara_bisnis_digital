use laravel::model::{Changes, Draft, Faker, HasMany, Hooks, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::models::UmkmProfile;
use crate::services::slug;

#[model(hooks)]
pub struct Category {
    pub id: u64,
    pub nama_kategori: String,
    pub slug: String,
    pub icon: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many(foreign_key = "kategori_id")]
    pub umkm_profiles: HasMany<UmkmProfile>,
}

impl Hooks for Category {
    async fn creating(category: &mut Draft<Self>) -> laravel::Result<()> {
        let current = category.get(Category::slug).cloned().unwrap_or_default();

        if current.is_empty() {
            let name = category.get(Category::nama_kategori).cloned().unwrap_or_default();
            let unique = slug::unique_category_slug(&name, None).await?;
            category.set(Category::slug, unique);
        }

        Ok(())
    }

    async fn updating(&mut self, changes: &Changes<Self>) -> laravel::Result<()> {
        if self.slug.is_empty() || changes.has(Category::nama_kategori) {
            self.slug = slug::unique_category_slug(&self.nama_kategori, Some(self.id)).await?;
        }

        Ok(())
    }
}

impl Category {
    pub async fn can_be_deleted(&self) -> laravel::Result<bool> {
        Ok(self.umkm_profiles().count().await? == 0)
    }
}

#[factory(Category)]
pub struct CategoryFactory;

impl CategoryFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Category> {
        let name = fake.words(2);
        let slug = name.slug();

        create!(Category {
            nama_kategori: name,
            slug,
        })
    }
}
