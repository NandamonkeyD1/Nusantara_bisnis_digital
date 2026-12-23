use laravel::prelude::*;

use crate::models::{Article, Category, Page, Tenant, UmkmProfile};

pub fn slugify(text: &str) -> String {
    text.ascii().slug()
}

pub async fn unique_profile_slug(name: &str, exclude_id: Option<u64>) -> laravel::Result<String> {
    let base = non_empty_base(slugify(name));
    unique_slug(&base, |candidate| async move {
        let mut query = UmkmProfile::query().filter(UmkmProfile::slug.eq(candidate));

        if let Some(id) = exclude_id {
            query = query.filter(UmkmProfile::id.ne(id));
        }

        query.exists().await
    })
    .await
}

pub async fn unique_category_slug(name: &str, exclude_id: Option<u64>) -> laravel::Result<String> {
    let mut base = slugify(name);
    if base.is_empty() {
        base = "kategori".to_owned();
    }

    unique_slug(&base, |candidate| async move {
        let mut query = Category::query().filter(Category::slug.eq(candidate));

        if let Some(id) = exclude_id {
            query = query.filter(Category::id.ne(id));
        }

        query.exists().await
    })
    .await
}

pub async fn unique_tenant_slug(name: &str, exclude_id: Option<u64>) -> laravel::Result<String> {
    let mut base = slugify(name);
    if base.is_empty() {
        base = "bisnis".to_owned();
    }
    // Reserved platform paths can never be tenant subdomains.
    const RESERVED: &[&str] = &["s", "app", "admin", "superadmin", "login", "register", "dashboard", "api", "harga", "katalog"];
    if RESERVED.contains(&base.as_str()) {
        base = format!("{base}-bisnis");
    }
    unique_slug(&base, |candidate| async move {
        let mut query = Tenant::query().filter(Tenant::slug.eq(candidate));
        if let Some(id) = exclude_id {
            query = query.filter(Tenant::id.ne(id));
        }
        query.exists().await
    })
    .await
}

pub async fn unique_page_slug(tenant_id: u64, title: &str, exclude_id: Option<u64>) -> laravel::Result<String> {
    let mut base = slugify(title);
    if base.is_empty() {
        base = "halaman".to_owned();
    }
    unique_slug(&base, |candidate| async move {
        let mut query = Page::query()
            .filter(Page::tenant_id.eq(tenant_id) & Page::slug.eq(candidate));
        if let Some(id) = exclude_id {
            query = query.filter(Page::id.ne(id));
        }
        query.exists().await
    })
    .await
}

pub async fn unique_article_slug(tenant_id: u64, title: &str, exclude_id: Option<u64>) -> laravel::Result<String> {
    let mut base = slugify(title);
    if base.is_empty() {
        base = "artikel".to_owned();
    }
    unique_slug(&base, |candidate| async move {
        let mut query = Article::query()
            .filter(Article::tenant_id.eq(tenant_id) & Article::slug.eq(candidate));
        if let Some(id) = exclude_id {
            query = query.filter(Article::id.ne(id));
        }
        query.exists().await
    })
    .await
}

fn non_empty_base(base: String) -> String {
    if base.is_empty() { "umkm".to_owned() } else { base }
}

async fn unique_slug<F, Fut>(base: &str, exists: F) -> laravel::Result<String>
where
    F: Fn(String) -> Fut,
    Fut: std::future::Future<Output = laravel::Result<bool>>,
{
    let mut candidate = base.to_owned();
    let mut suffix = 1;

    while exists(candidate.clone()).await? {
        candidate = format!("{base}-{suffix}");
        suffix += 1;
    }

    Ok(candidate)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugify_matches_php_str_slug() {
        assert_eq!(slugify("Warung Makan Bu Siti"), "warung-makan-bu-siti");
        assert_eq!(slugify("Makanan & Minuman"), "makanan-minuman");
        assert_eq!(slugify("Jasa & Layanan"), "jasa-layanan");
        assert_eq!(slugify("Fashion & Pakaian"), "fashion-pakaian");
    }
}
