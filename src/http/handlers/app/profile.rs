use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::inertia::{self, props};
use laravel::model::update;
use laravel::prelude::*;

use crate::models::User;
use crate::services::umkm;

use super::present;

pub async fn show(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let website = super::own_website(&tenant).await?;
    let template = super::own_template(&website).await?;
    let entitlement = super::own_entitlement(&tenant).await?;

    Ok(inertia::render(
        "App/Profile",
        props! {
            tenant => present::tenant_props(&tenant),
            website => present::website_props(&website, &template),
            entitlement => present::entitlement_props(&entitlement),
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateForm {
    #[validate(required, max_length(160))]
    company_name: String,
    #[validate(max_length(190))]
    tagline: Option<String>,
    #[validate(max_length(5000))]
    description: Option<String>,
    founded_year: Option<i32>,
    #[validate(max_length(120))]
    business_category: Option<String>,
    #[validate(max_length(255))]
    address: Option<String>,
    #[validate(max_length(120))]
    city: Option<String>,
    #[validate(max_length(120))]
    province: Option<String>,
    #[validate(max_length(20))]
    postal_code: Option<String>,
    #[validate(max_length(80))]
    country: Option<String>,
    #[validate(max_length(30))]
    phone: Option<String>,
    #[validate(email, max_length(190))]
    email: Option<String>,
    #[validate(max_length(30))]
    whatsapp: Option<String>,
    #[validate(max_length(190))]
    operating_hours: Option<String>,
    #[validate(url, max_length(500))]
    maps_url: Option<String>,
    #[validate(
        image.message("Berkas harus berupa gambar JPG, PNG, atau WebP yang valid."),
        max_kilobytes(5120).message("Ukuran gambar maksimal 5 MB."),
        label = "gambar"
    )]
    logo: Option<UploadedFile>,
    #[validate(
        image.message("Berkas harus berupa gambar JPG, PNG, atau WebP yang valid."),
        max_kilobytes(5120).message("Ukuran gambar maksimal 5 MB."),
        label = "gambar"
    )]
    photo: Option<UploadedFile>,
}

fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

pub async fn update(auth: Authenticated<User>, Valid(form): Valid<UpdateForm>) -> laravel::Result<Redirect> {
    let mut tenant = super::own_tenant(&auth).await?;
    super::guard_editable(&tenant).await?;

    let logo_path = match form.logo {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => tenant.logo_path.clone(),
    };
    let photo_path = match form.photo {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => tenant.photo_path.clone(),
    };

    update!(tenant {
        company_name: form.company_name.trim().to_owned(),
        logo_path,
        tagline: clean(form.tagline),
        description: clean(form.description),
        founded_year: form.founded_year.filter(|year| (1800..=2100).contains(year)),
        business_category: clean(form.business_category),
        address: clean(form.address),
        city: clean(form.city),
        province: clean(form.province),
        postal_code: clean(form.postal_code),
        country: clean(form.country),
        phone: clean(form.phone),
        email: clean(form.email),
        whatsapp: clean(form.whatsapp),
        operating_hours: clean(form.operating_hours),
        maps_url: clean(form.maps_url),
        photo_path,
    })
    .await?;

    super::back_with_flash("success", "Profil perusahaan tersimpan.")
}
