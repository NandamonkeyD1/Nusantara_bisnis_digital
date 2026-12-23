use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::inertia::{self, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{Article, Gallery, Portfolio, Product, Service, Tenant, Testimonial, User};
use crate::services::{entitlements, slug, umkm};

use super::present;

fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

#[laravel::input]
#[validate(authenticated)]
pub struct MoveForm {
    #[validate(required, max_length(10))]
    direction: String,
}

// ---------------------------------------------------------------- Services

pub async fn services_index(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let entitlement = super::own_entitlement(&tenant).await?;
    let services = Service::query()
        .filter(Service::tenant_id.eq(tenant.id))
        .order_by(Service::sort_order)
        .get()
        .await?;

    Ok(inertia::render(
        "App/Services",
        props! {
            tenant => present::tenant_props(&tenant),
            services => services.iter().map(present::service_props).collect::<Vec<_>>(),
            entitlement => present::entitlement_props(&entitlement),
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct ServiceForm {
    #[validate(required, max_length(160))]
    name: String,
    #[validate(max_length(5000))]
    description: Option<String>,
    #[serde(default)]
    is_active: bool,
    #[validate(
        image.message("Berkas harus berupa gambar JPG, PNG, atau WebP yang valid."),
        max_kilobytes(5120).message("Ukuran gambar maksimal 5 MB."),
        label = "gambar"
    )]
    image: Option<UploadedFile>,
}

async fn own_service(tenant: &Tenant, id: u64) -> laravel::Result<Service> {
    Service::query()
        .filter(Service::id.eq(id) & Service::tenant_id.eq(tenant.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn services_store(auth: Authenticated<User>, Valid(form): Valid<ServiceForm>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let entitlement = match super::guard_quota(&tenant, "services").await? {
        Ok(entitlement) => entitlement,
        Err(redirect) => return Ok(redirect),
    };
    let image_path = match form.image {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => None,
    };
    let rows = Service::query().filter(Service::tenant_id.eq(tenant.id)).get().await?;
    create!(Service {
        tenant_id: tenant.id,
        name: form.name.trim().to_owned(),
        description: clean(form.description),
        image_path,
        sort_order: rows.iter().map(|row| row.sort_order).max().unwrap_or(0) + 10,
        is_active: form.is_active,
    })
    .await?;
    super::back_with_flash("success", "Layanan ditambahkan.")
}

pub async fn services_update(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<ServiceForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut service = own_service(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    let image_path = match form.image {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => service.image_path.clone(),
    };
    update!(service {
        name: form.name.trim().to_owned(),
        description: clean(form.description),
        image_path,
        is_active: form.is_active,
    })
    .await?;
    super::back_with_flash("success", "Layanan tersimpan.")
}

pub async fn services_destroy(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let service = own_service(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    service.delete().await?;
    super::back_with_flash("success", "Layanan dihapus.")
}

pub async fn services_move(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<MoveForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    own_service(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    let mut rows = Service::query()
        .filter(Service::tenant_id.eq(tenant.id))
        .order_by(Service::sort_order)
        .get()
        .await?;
    swap_orders(
        &mut rows,
        id,
        &form.direction,
        |row| row.sort_order,
        |row, order| {
            row.sort_order = order;
        },
    )
    .await?;
    super::back_with_flash("success", "Urutan diperbarui.")
}

// ---------------------------------------------------------------- Products

pub async fn products_index(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let entitlement = super::own_entitlement(&tenant).await?;
    let products = Product::query()
        .filter(Product::tenant_id.eq(tenant.id))
        .order_by(Product::sort_order)
        .get()
        .await?;

    let products_page_active = crate::models::Page::query()
        .filter(
            crate::models::Page::tenant_id.eq(tenant.id)
                & crate::models::Page::r#type.eq(crate::models::PageType::Products)
                & crate::models::Page::is_active.eq(true),
        )
        .exists()
        .await?;

    Ok(inertia::render(
        "App/Products",
        props! {
            tenant => present::tenant_props(&tenant),
            products => products.iter().map(present::product_props).collect::<Vec<_>>(),
            entitlement => present::entitlement_props(&entitlement),
            products_page_active => products_page_active,
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct ProductForm {
    #[validate(required, max_length(160))]
    name: String,
    #[validate(max_length(5000))]
    description: Option<String>,
    #[validate(max_length(160))]
    category: Option<String>,
    #[validate(max_length(80))]
    price_label: Option<String>,
    #[serde(default)]
    is_active: bool,
    #[validate(
        image.message("Berkas harus berupa gambar JPG, PNG, atau WebP yang valid."),
        max_kilobytes(5120).message("Ukuran gambar maksimal 5 MB."),
        label = "gambar"
    )]
    image: Option<UploadedFile>,
}

async fn own_product(tenant: &Tenant, id: u64) -> laravel::Result<Product> {
    Product::query()
        .filter(Product::id.eq(id) & Product::tenant_id.eq(tenant.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn products_store(auth: Authenticated<User>, Valid(form): Valid<ProductForm>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let _entitlement = match super::guard_quota(&tenant, "products").await? {
        Ok(entitlement) => entitlement,
        Err(redirect) => return Ok(redirect),
    };
    let image_path = match form.image {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => None,
    };
    let rows = Product::query().filter(Product::tenant_id.eq(tenant.id)).get().await?;
    create!(Product {
        tenant_id: tenant.id,
        name: form.name.trim().to_owned(),
        description: clean(form.description),
        image_path,
        category: clean(form.category),
        price_label: clean(form.price_label),
        sort_order: rows.iter().map(|row| row.sort_order).max().unwrap_or(0) + 10,
        is_active: form.is_active,
    })
    .await?;
    super::back_with_flash("success", "Produk ditambahkan.")
}

pub async fn products_update(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<ProductForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut product = own_product(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    let image_path = match form.image {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => product.image_path.clone(),
    };
    update!(product {
        name: form.name.trim().to_owned(),
        description: clean(form.description),
        image_path,
        category: clean(form.category),
        price_label: clean(form.price_label),
        is_active: form.is_active,
    })
    .await?;
    super::back_with_flash("success", "Produk tersimpan.")
}

pub async fn products_destroy(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let product = own_product(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    product.delete().await?;
    super::back_with_flash("success", "Produk dihapus.")
}

pub async fn products_move(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<MoveForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    own_product(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    let mut rows = Product::query()
        .filter(Product::tenant_id.eq(tenant.id))
        .order_by(Product::sort_order)
        .get()
        .await?;
    swap_orders(
        &mut rows,
        id,
        &form.direction,
        |row| row.sort_order,
        |row, order| {
            row.sort_order = order;
        },
    )
    .await?;
    super::back_with_flash("success", "Urutan diperbarui.")
}

// -------------------------------------------------------------- Portfolios

pub async fn portfolios_index(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let entitlement = super::own_entitlement(&tenant).await?;
    let portfolios = Portfolio::query()
        .filter(Portfolio::tenant_id.eq(tenant.id))
        .order_by(Portfolio::sort_order)
        .get()
        .await?;

    Ok(inertia::render(
        "App/Portfolios",
        props! {
            tenant => present::tenant_props(&tenant),
            portfolios => portfolios.iter().map(present::portfolio_props).collect::<Vec<_>>(),
            entitlement => present::entitlement_props(&entitlement),
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct PortfolioForm {
    #[validate(required, max_length(190))]
    title: String,
    #[validate(max_length(5000))]
    description: Option<String>,
    #[validate(max_length(160))]
    category: Option<String>,
    #[serde(default)]
    is_active: bool,
    #[validate(
        image.message("Berkas harus berupa gambar JPG, PNG, atau WebP yang valid."),
        max_kilobytes(5120).message("Ukuran gambar maksimal 5 MB."),
        label = "gambar"
    )]
    image: Option<UploadedFile>,
}

async fn own_portfolio(tenant: &Tenant, id: u64) -> laravel::Result<Portfolio> {
    Portfolio::query()
        .filter(Portfolio::id.eq(id) & Portfolio::tenant_id.eq(tenant.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn portfolios_store(
    auth: Authenticated<User>,
    Valid(form): Valid<PortfolioForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let entitlement = match super::guard_quota(&tenant, "portfolios").await? {
        Ok(entitlement) => entitlement,
        Err(redirect) => return Ok(redirect),
    };
    let image_path = match form.image {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => None,
    };
    let rows = Portfolio::query()
        .filter(Portfolio::tenant_id.eq(tenant.id))
        .get()
        .await?;
    create!(Portfolio {
        tenant_id: tenant.id,
        name: form.title.trim().to_owned(),
        description: clean(form.description),
        image_path,
        category: clean(form.category),
        sort_order: rows.iter().map(|row| row.sort_order).max().unwrap_or(0) + 10,
        is_active: form.is_active,
    })
    .await?;
    super::back_with_flash("success", "Portofolio ditambahkan.")
}

pub async fn portfolios_update(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<PortfolioForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut portfolio = own_portfolio(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    let image_path = match form.image {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => portfolio.image_path.clone(),
    };
    update!(portfolio {
        name: form.title.trim().to_owned(),
        description: clean(form.description),
        image_path,
        category: clean(form.category),
        is_active: form.is_active,
    })
    .await?;
    super::back_with_flash("success", "Portofolio tersimpan.")
}

pub async fn portfolios_destroy(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let portfolio = own_portfolio(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    portfolio.delete().await?;
    super::back_with_flash("success", "Portofolio dihapus.")
}

pub async fn portfolios_move(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<MoveForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    own_portfolio(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    let mut rows = Portfolio::query()
        .filter(Portfolio::tenant_id.eq(tenant.id))
        .order_by(Portfolio::sort_order)
        .get()
        .await?;
    swap_orders(
        &mut rows,
        id,
        &form.direction,
        |row| row.sort_order,
        |row, order| {
            row.sort_order = order;
        },
    )
    .await?;
    super::back_with_flash("success", "Urutan diperbarui.")
}

// --------------------------------------------------------------- Galleries

pub async fn galleries_index(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let entitlement = super::own_entitlement(&tenant).await?;
    let galleries = Gallery::query()
        .filter(Gallery::tenant_id.eq(tenant.id))
        .order_by(Gallery::sort_order)
        .get()
        .await?;

    Ok(inertia::render(
        "App/Galleries",
        props! {
            tenant => present::tenant_props(&tenant),
            galleries => galleries.iter().map(present::gallery_props).collect::<Vec<_>>(),
            entitlement => present::entitlement_props(&entitlement),
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct GalleryForm {
    #[validate(max_length(190))]
    title: Option<String>,
    #[validate(max_length(255))]
    alt_text: Option<String>,
    #[validate(
        image.message("Berkas harus berupa gambar JPG, PNG, atau WebP yang valid."),
        max_kilobytes(5120).message("Ukuran gambar maksimal 5 MB."),
        label = "gambar"
    )]
    image: Option<UploadedFile>,
}

async fn own_gallery(tenant: &Tenant, id: u64) -> laravel::Result<Gallery> {
    Gallery::query()
        .filter(Gallery::id.eq(id) & Gallery::tenant_id.eq(tenant.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn galleries_store(auth: Authenticated<User>, Valid(form): Valid<GalleryForm>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let entitlement = match super::guard_quota(&tenant, "galleries").await? {
        Ok(entitlement) => entitlement,
        Err(redirect) => return Ok(redirect),
    };
    let Some(file) = form.image else {
        return super::back_with_error("Pilih foto untuk diunggah.");
    };
    let image_path = umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?;
    let rows = Gallery::query().filter(Gallery::tenant_id.eq(tenant.id)).get().await?;
    create!(Gallery {
        tenant_id: tenant.id,
        image_path,
        title: clean(form.title),
        alt_text: clean(form.alt_text),
        sort_order: rows.iter().map(|row| row.sort_order).max().unwrap_or(0) + 10,
    })
    .await?;
    super::back_with_flash("success", "Foto galeri ditambahkan.")
}

pub async fn galleries_update(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<GalleryForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut gallery = own_gallery(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    let image_path = match form.image {
        Some(file) => umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?,
        None => gallery.image_path.clone(),
    };
    update!(gallery {
        image_path,
        title: clean(form.title),
        alt_text: clean(form.alt_text),
    })
    .await?;
    super::back_with_flash("success", "Foto galeri tersimpan.")
}

pub async fn galleries_destroy(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let gallery = own_gallery(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    gallery.delete().await?;
    super::back_with_flash("success", "Foto galeri dihapus.")
}

pub async fn galleries_move(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<MoveForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    own_gallery(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    let mut rows = Gallery::query()
        .filter(Gallery::tenant_id.eq(tenant.id))
        .order_by(Gallery::sort_order)
        .get()
        .await?;
    swap_orders(
        &mut rows,
        id,
        &form.direction,
        |row| row.sort_order,
        |row, order| {
            row.sort_order = order;
        },
    )
    .await?;
    super::back_with_flash("success", "Urutan diperbarui.")
}

// ------------------------------------------------------------ Testimonials

pub async fn testimonials_index(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let entitlement = super::own_entitlement(&tenant).await?;
    let testimonials = Testimonial::query()
        .filter(Testimonial::tenant_id.eq(tenant.id))
        .order_by(Testimonial::sort_order)
        .get()
        .await?;

    Ok(inertia::render(
        "App/Testimonials",
        props! {
            tenant => present::tenant_props(&tenant),
            testimonials => testimonials.iter().map(present::testimonial_props).collect::<Vec<_>>(),
            entitlement => present::entitlement_props(&entitlement),
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct TestimonialForm {
    #[validate(required, max_length(160))]
    name: String,
    #[validate(required, max_length(5000))]
    content: String,
    rating: Option<i32>,
    #[serde(default)]
    is_published: bool,
    #[validate(
        image.message("Berkas harus berupa gambar JPG, PNG, atau WebP yang valid."),
        max_kilobytes(5120).message("Ukuran gambar maksimal 5 MB."),
        label = "gambar"
    )]
    photo: Option<UploadedFile>,
}

async fn own_testimonial(tenant: &Tenant, id: u64) -> laravel::Result<Testimonial> {
    Testimonial::query()
        .filter(Testimonial::id.eq(id) & Testimonial::tenant_id.eq(tenant.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn testimonials_store(
    auth: Authenticated<User>,
    Valid(form): Valid<TestimonialForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let entitlement = match super::guard_quota(&tenant, "testimonials").await? {
        Ok(entitlement) => entitlement,
        Err(redirect) => return Ok(redirect),
    };
    let photo_path = match form.photo {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => None,
    };
    let rows = Testimonial::query()
        .filter(Testimonial::tenant_id.eq(tenant.id))
        .get()
        .await?;
    create!(Testimonial {
        tenant_id: tenant.id,
        name: form.name.trim().to_owned(),
        comment: form.content.trim().to_owned(),
        rating: form.rating.filter(|rating| (1..=5).contains(rating)).unwrap_or(5) as u8,
        photo_path,
        sort_order: rows.iter().map(|row| row.sort_order).max().unwrap_or(0) + 10,
        is_published: form.is_published,
    })
    .await?;
    super::back_with_flash("success", "Testimoni ditambahkan.")
}

pub async fn testimonials_update(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<TestimonialForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut testimonial = own_testimonial(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    let photo_path = match form.photo {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => testimonial.photo_path.clone(),
    };
    update!(testimonial {
        name: form.name.trim().to_owned(),
        comment: form.content.trim().to_owned(),
        rating: form.rating.filter(|rating| (1..=5).contains(rating)).unwrap_or(5) as u8,
        photo_path,
        is_published: form.is_published,
    })
    .await?;
    super::back_with_flash("success", "Testimoni tersimpan.")
}

pub async fn testimonials_destroy(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let testimonial = own_testimonial(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    testimonial.delete().await?;
    super::back_with_flash("success", "Testimoni dihapus.")
}

pub async fn testimonials_move(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<MoveForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    own_testimonial(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    let mut rows = Testimonial::query()
        .filter(Testimonial::tenant_id.eq(tenant.id))
        .order_by(Testimonial::sort_order)
        .get()
        .await?;
    swap_orders(
        &mut rows,
        id,
        &form.direction,
        |row| row.sort_order,
        |row, order| {
            row.sort_order = order;
        },
    )
    .await?;
    super::back_with_flash("success", "Urutan diperbarui.")
}

// ---------------------------------------------------------------- Articles

pub async fn articles_index(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let entitlement = super::own_entitlement(&tenant).await?;
    let articles = Article::query()
        .filter(Article::tenant_id.eq(tenant.id))
        .order_by(Article::created_at.desc())
        .get()
        .await?;

    Ok(inertia::render(
        "App/Articles",
        props! {
            tenant => present::tenant_props(&tenant),
            articles => articles.iter().map(present::article_props).collect::<Vec<_>>(),
            entitlement => present::entitlement_props(&entitlement),
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct ArticleForm {
    #[validate(required, max_length(190))]
    title: String,
    #[validate(max_length(120))]
    slug: Option<String>,
    #[validate(max_length(500))]
    excerpt: Option<String>,
    #[validate(required, max_length(50000))]
    body: String,
    #[validate(max_length(190))]
    meta_title: Option<String>,
    #[validate(max_length(500))]
    meta_description: Option<String>,
    #[serde(default)]
    is_published: bool,
    #[validate(
        image.message("Berkas harus berupa gambar JPG, PNG, atau WebP yang valid."),
        max_kilobytes(5120).message("Ukuran gambar maksimal 5 MB."),
        label = "gambar"
    )]
    image: Option<UploadedFile>,
}

async fn own_article(tenant: &Tenant, id: u64) -> laravel::Result<Article> {
    Article::query()
        .filter(Article::id.eq(id) & Article::tenant_id.eq(tenant.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn articles_store(auth: Authenticated<User>, Valid(form): Valid<ArticleForm>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let entitlement = match super::guard_quota(&tenant, "articles").await? {
        Ok(entitlement) => entitlement,
        Err(redirect) => return Ok(redirect),
    };
    let requested = clean(form.slug).unwrap_or_else(|| slug::slugify(&form.title));
    let article_slug = slug::unique_article_slug(tenant.id, &requested, None).await?;
    let image_path = match form.image {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => None,
    };
    create!(Article {
        tenant_id: tenant.id,
        title: form.title.trim().to_owned(),
        slug: article_slug,
        excerpt: clean(form.excerpt),
        body: Some(form.body.trim().to_owned()),
        image_path,
        meta_title: clean(form.meta_title),
        meta_description: clean(form.meta_description),
        is_published: form.is_published,
        published_at: if form.is_published {
            Some(laravel::now().timestamp())
        } else {
            None
        },
    })
    .await?;
    super::back_with_flash("success", "Artikel ditambahkan.")
}

pub async fn articles_update(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<ArticleForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut article = own_article(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    let requested = clean(form.slug).unwrap_or_else(|| article.slug.clone());
    let article_slug = slug::unique_article_slug(tenant.id, &requested, Some(article.id)).await?;
    let image_path = match form.image {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => article.image_path.clone(),
    };
    let published_at = if form.is_published && article.published_at.is_none() {
        Some(laravel::now().timestamp())
    } else {
        article.published_at.clone()
    };
    update!(article {
        title: form.title.trim().to_owned(),
        slug: article_slug,
        excerpt: clean(form.excerpt),
        body: Some(form.body.trim().to_owned()),
        image_path,
        meta_title: clean(form.meta_title),
        meta_description: clean(form.meta_description),
        is_published: form.is_published,
        published_at,
    })
    .await?;
    super::back_with_flash("success", "Artikel tersimpan.")
}

pub async fn articles_destroy(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let article = own_article(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    article.delete().await?;
    super::back_with_flash("success", "Artikel dihapus.")
}

// ------------------------------------------------------------------ shared

trait HasId {
    fn row_id(&self) -> u64;
}

macro_rules! has_id {
    ($($model:ty),+) => {
        $(impl HasId for $model {
            fn row_id(&self) -> u64 {
                self.id
            }
        })+
    };
}

has_id!(Service, Product, Portfolio, Gallery, Testimonial);

trait PersistOrder {
    async fn persist_order(&mut self, order: i32) -> laravel::Result<()>;
}

macro_rules! persist_order {
    ($($model:ty),+) => {
        $(impl PersistOrder for $model {
            async fn persist_order(&mut self, order: i32) -> laravel::Result<()> {
                update!(*self { sort_order: order }).await?;
                Ok(())
            }
        })+
    };
}

persist_order!(Service, Product, Portfolio, Gallery, Testimonial);

async fn swap_orders<T>(
    rows: &mut [T],
    id: u64,
    direction: &str,
    get_order: impl Fn(&T) -> i32,
    _set_order: impl Fn(&mut T, i32),
) -> laravel::Result<()>
where
    T: HasId + PersistOrder,
{
    let Some(index) = rows.iter().position(|row| row.row_id() == id) else {
        return Ok(());
    };
    let target = if direction == "up" {
        index.checked_sub(1)
    } else {
        index.checked_add(1)
    };
    let Some(target) = target.filter(|target| *target < rows.len()) else {
        return Ok(());
    };
    let current_order = get_order(&rows[index]);
    let target_order = get_order(&rows[target]);
    let (first, second) = if index < target {
        let (left, right) = rows.split_at_mut(target);
        (&mut left[index], &mut right[0])
    } else {
        let (left, right) = rows.split_at_mut(index);
        (&mut right[0], &mut left[target])
    };
    first.persist_order(target_order).await?;
    second.persist_order(current_order).await?;
    Ok(())
}
