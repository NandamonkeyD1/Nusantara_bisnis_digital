use laravel::db::Json;
use laravel::model::{BelongsTo, Changes, Draft, Faker, HasMany, Hooks, IntoCreate, create, factory, model};
use laravel::numeric::Decimal;
use laravel::time::Timestamp;

use crate::models::{Category, District, ProfileFlag, User};
use crate::services::{completion, seo, slug};

#[model(hooks)]
pub struct UmkmProfile {
    pub id: u64,
    pub user_id: u64,
    pub nama_usaha: String,
    pub slug: String,
    pub kategori_id: u64,
    pub kecamatan_id: u64,
    pub deskripsi: String,
    pub whatsapp: String,
    pub logo_path: Option<String>,
    pub photos: Option<Json<Vec<String>>>,
    #[default]
    pub is_published: bool,
    pub latitude: Option<Decimal>,
    pub longitude: Option<Decimal>,
    pub alamat_lengkap: Option<String>,
    pub seo_title: Option<String>,
    pub seo_description: Option<String>,
    #[default]
    pub profile_completion_score: u8,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,

    #[belongs_to(foreign_key = "kategori_id")]
    pub category: BelongsTo<Category>,

    #[belongs_to(foreign_key = "kecamatan_id")]
    pub district: BelongsTo<District>,

    #[has_many]
    pub flags: HasMany<ProfileFlag>,
}

impl Hooks for UmkmProfile {
    async fn creating(profile: &mut Draft<Self>) -> laravel::Result<()> {
        let current_slug = profile.get(UmkmProfile::slug).cloned().unwrap_or_default();

        if current_slug.is_empty() {
            let name = profile.get(UmkmProfile::nama_usaha).cloned().unwrap_or_default();
            let unique = slug::unique_profile_slug(&name, None).await?;
            profile.set(UmkmProfile::slug, unique);
        }

        let nama_usaha = profile.get(UmkmProfile::nama_usaha).cloned().unwrap_or_default();
        let kategori_id = profile.get(UmkmProfile::kategori_id).copied().unwrap_or_default();
        let kecamatan_id = profile.get(UmkmProfile::kecamatan_id).copied().unwrap_or_default();
        let deskripsi = profile.get(UmkmProfile::deskripsi).cloned().unwrap_or_default();
        let whatsapp = profile.get(UmkmProfile::whatsapp).cloned().unwrap_or_default();
        let has_photo = profile
            .get(UmkmProfile::logo_path)
            .cloned()
            .flatten()
            .map(|path| !path.is_empty())
            .unwrap_or(false)
            || profile
                .get(UmkmProfile::photos)
                .cloned()
                .flatten()
                .map(|photos| !photos.0.is_empty())
                .unwrap_or(false);
        let has_location = profile.get(UmkmProfile::latitude).cloned().flatten().is_some()
            && profile.get(UmkmProfile::longitude).cloned().flatten().is_some();

        let (title, description) = seo::generate_for(&nama_usaha, kategori_id, kecamatan_id, &deskripsi).await?;
        profile.set(UmkmProfile::seo_title, Some(title));
        profile.set(UmkmProfile::seo_description, Some(description));
        profile.set(
            UmkmProfile::profile_completion_score,
            completion::evaluate_parts(
                &nama_usaha,
                kategori_id,
                kecamatan_id,
                &deskripsi,
                &whatsapp,
                has_photo,
                has_location,
            )
            .score,
        );

        Ok(())
    }

    async fn updating(&mut self, changes: &Changes<Self>) -> laravel::Result<()> {
        if changes.has(UmkmProfile::nama_usaha)
            || changes.has(UmkmProfile::kategori_id)
            || changes.has(UmkmProfile::kecamatan_id)
            || changes.has(UmkmProfile::deskripsi)
        {
            let (title, description) = seo::generate_for_profile(self).await?;
            self.seo_title = Some(title);
            self.seo_description = Some(description);
        }

        self.profile_completion_score = completion::score(self);

        Ok(())
    }
}

impl UmkmProfile {
    pub fn photos_vec(&self) -> Vec<String> {
        self.photos.as_ref().map(|photos| photos.0.clone()).unwrap_or_default()
    }

    pub fn has_location(&self) -> bool {
        self.latitude.is_some() && self.longitude.is_some()
    }

    pub fn whatsapp_link(&self) -> String {
        whatsapp_link_for(&self.whatsapp)
    }

    pub fn google_maps_link(&self) -> Option<String> {
        match (&self.latitude, &self.longitude) {
            (Some(lat), Some(lng)) => Some(format!("https://maps.google.com/?q={lat},{lng}")),
            _ => None,
        }
    }
}

pub fn whatsapp_link_for(whatsapp: &str) -> String {
    let digits: String = whatsapp.chars().filter(char::is_ascii_digit).collect();

    let international = if let Some(rest) = digits.strip_prefix('0') {
        format!("62{rest}")
    } else {
        digits
    };

    format!("https://wa.me/{international}")
}

#[factory(UmkmProfile)]
pub struct UmkmProfileFactory;

impl UmkmProfileFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<UmkmProfile> {
        let name = fake.company();

        create!(UmkmProfile {
            user: User::factory(),
            nama_usaha: name.clone(),
            slug: slug::slugify(&name),
            category: Category::factory(),
            district: District::factory(),
            deskripsi: fake.paragraph(),
            whatsapp: format!("08{}", fake.number(10_000_000..=99_999_999)),
            is_published: true,
        })
    }

    pub fn published(self) -> Self {
        self.state(|profile, _| profile.is_published(true))
    }

    pub fn unpublished(self) -> Self {
        self.state(|profile, _| profile.is_published(false))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn whatsapp_link_normalizes_local_number() {
        assert_eq!(whatsapp_link_for("081234567890"), "https://wa.me/6281234567890");
    }

    #[test]
    fn whatsapp_link_strips_non_digits() {
        assert_eq!(whatsapp_link_for("+62 812-3456-7890"), "https://wa.me/6281234567890");
    }
}
