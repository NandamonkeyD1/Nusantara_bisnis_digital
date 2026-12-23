use laravel::auth::Authenticated;
use laravel::inertia::{self, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{User, UserRole};
use crate::services::provisioning;

#[laravel::query]
pub struct IndexQuery {
    pub role: Option<String>,
    pub search: Option<String>,
}

#[derive(Serialize)]
struct UserRow {
    id: u64,
    name: String,
    email: String,
    role: String,
    has_profile: bool,
    created_at: String,
}

pub async fn index(Query(query): Query<IndexQuery>) -> laravel::Result<Response> {
    let mut builder = User::query().with(User::umkm_profile);

    if let Some(role) = query.role.as_deref().filter(|role| !role.is_empty()) {
        let role = match role {
            "umkm" => Some(UserRole::Umkm),
            "admin" => Some(UserRole::Admin),
            "super_admin" => Some(UserRole::SuperAdmin),
            _ => None,
        };
        if let Some(role) = role {
            builder = builder.filter(User::role.eq(role));
        }
    }

    if let Some(search) = query.search.as_deref().filter(|term| !term.is_empty()) {
        builder = builder.filter(User::name.contains(search) | User::email.contains(search));
    }

    let page = builder
        .latest(User::created_at)
        .paginate(20)
        .await?
        .map(|user| UserRow {
            id: user.id,
            name: user.name.clone(),
            email: user.email.clone(),
            role: user.role.value().to_string(),
            has_profile: user.umkm_profile.is_some(),
            created_at: user.created_at.format("%d %b %Y"),
        });

    Ok(inertia::render(
        "SuperAdmin/Users/Index",
        props! {
            "users" => page,
            "filters" => serde_json::json!({
                "role": query.role.clone().unwrap_or_default(),
                "search": query.search.clone().unwrap_or_default(),
            }),
        },
    )
    .into_response())
}

pub async fn create() -> laravel::Result<Response> {
    Ok(inertia::render("SuperAdmin/Users/Create", props! {}).into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct StoreForm {
    #[validate(required, max_length(255))]
    pub name: String,
    #[validate(required, email, max_length(255), unique(User::email))]
    pub email: String,
    #[validate(required, password)]
    pub password: String,
    #[validate(required, one_of("umkm", "super_admin"))]
    pub role: String,
    #[validate(max_length(190))]
    pub company_name: Option<String>,
    #[validate(max_length(32))]
    pub phone: Option<String>,
}

fn parse_role(value: &str) -> UserRole {
    match value {
        "admin" => UserRole::Admin,
        "super_admin" => UserRole::SuperAdmin,
        _ => UserRole::Umkm,
    }
}

pub async fn store(Valid(form): Valid<StoreForm>) -> laravel::Result<Redirect> {
    let role = parse_role(&form.role);
    let company_name = form
        .company_name
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty());
    if role == UserRole::Umkm && company_name.is_none() {
        inertia::flash("error", "Nama perusahaan wajib diisi untuk Admin Tenant.")?;
        return Ok(Redirect::back());
    }

    // Akun yang dibuat manual oleh Super Admin lahir terverifikasi:
    // platform yang memprovisioning-nya, bukan pendaftaran mandiri.
    let user = create!(User {
        name: &form.name,
        email: &form.email,
        password: &form.password,
        role,
        email_verified_at: Some(laravel::now().timestamp()),
    })
    .await?;

    if role == UserRole::Umkm {
        // Admin Tenant harus lahir dengan tenant + website + trial,
        // sama seperti registrasi mandiri (spek §11).
        provisioning::provision_tenant(&user, company_name.unwrap_or(&form.name), form.phone.as_deref()).await?;
        inertia::flash("success", "Admin Tenant ditambahkan beserta tenant dan masa trial-nya.")?;
    } else {
        inertia::flash("success", "User berhasil ditambahkan.")?;
    }

    Ok(redirect!(index))
}

pub async fn edit(Params(id): Params<u64>) -> laravel::Result<Response> {
    let user = User::query().filter(User::id.eq(id)).first().await?.or_abort(404)?;

    Ok(inertia::render(
        "SuperAdmin/Users/Edit",
        props! {
            "user" => serde_json::json!({
                "id": user.id,
                "name": user.name,
                "email": user.email,
                "role": user.role.value(),
                "company_name": provisioning::tenant_for_user(&user).await?.map(|tenant| tenant.company_name).unwrap_or_default(),
            }),
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateForm {
    #[validate(required, max_length(255))]
    pub name: String,
    #[validate(required, email, max_length(255), unique(User::email, ignore = route("user")))]
    pub email: String,
    #[validate(required, one_of("umkm", "super_admin"))]
    pub role: String,
    #[validate(password)]
    pub password: Option<String>,
    #[validate(max_length(190))]
    pub company_name: Option<String>,
}

pub async fn update(Params(id): Params<u64>, Valid(form): Valid<UpdateForm>) -> laravel::Result<Redirect> {
    let mut user = User::query().filter(User::id.eq(id)).first().await?.or_abort(404)?;

    // PHP: password only changes when filled (validated with defaults then).
    match form.password.as_deref().filter(|password| !password.is_empty()) {
        Some(password) => {
            update!(user {
                name: &form.name,
                email: &form.email,
                role: parse_role(&form.role),
                password: password,
            })
            .await?;
        }
        None => {
            update!(user {
                name: &form.name,
                email: &form.email,
                role: parse_role(&form.role),
            })
            .await?;
        }
    }

    if user.role == UserRole::Umkm && provisioning::tenant_for_user(&user).await?.is_none() {
        let company = form
            .company_name
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .unwrap_or(&user.name)
            .to_owned();
        provisioning::provision_tenant(&user, &company, None).await?;
    }

    inertia::flash("success", "User berhasil diupdate.")?;

    Ok(redirect!(index))
}

pub async fn destroy(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    if id == auth.id {
        inertia::flash("error", "Tidak dapat menghapus akun sendiri.")?;
        return Ok(Redirect::back());
    }

    let user = User::query().filter(User::id.eq(id)).first().await?.or_abort(404)?;
    user.delete().await?;

    inertia::flash("success", "User berhasil dihapus.")?;

    Ok(redirect!(index))
}
