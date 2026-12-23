use laravel::model::{Faker, HasMany, IntoCreate, create, factory, model};
use laravel::numeric::Decimal;
use laravel::time::Timestamp;

use crate::models::UmkmProfile;

#[model]
pub struct District {
    pub id: u64,
    pub nama_kecamatan: String,
    #[default]
    pub latitude: Option<Decimal>,
    #[default]
    pub longitude: Option<Decimal>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many(foreign_key = "kecamatan_id")]
    pub umkm_profiles: HasMany<UmkmProfile>,
}

impl District {
    pub async fn can_be_deleted(&self) -> laravel::Result<bool> {
        Ok(self.umkm_profiles().count().await? == 0)
    }
}

#[factory(District)]
pub struct DistrictFactory;

impl DistrictFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<District> {
        create!(District {
            nama_kecamatan: fake.city(),
            latitude: "-7.33050000".parse::<Decimal>().unwrap(),
            longitude: "110.50830000".parse::<Decimal>().unwrap(),
        })
    }
}
