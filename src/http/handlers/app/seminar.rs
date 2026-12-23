use laravel::auth::Authenticated;
use laravel::http::Download;
use laravel::inertia::{self, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{Seminar, SeminarRegistration, Tenant, User};
use crate::services::seminar as seminar_service;

use super::present;

fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

async fn own_seminar(tenant: &Tenant, id: u64) -> laravel::Result<Seminar> {
    Seminar::query()
        .filter(Seminar::id.eq(id) & Seminar::tenant_id.eq(tenant.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn index(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let website = super::own_website(&tenant).await?;
    let entitlement = super::own_entitlement(&tenant).await?;

    let seminars = Seminar::query()
        .filter(Seminar::tenant_id.eq(tenant.id))
        .order_by(Seminar::starts_at.asc())
        .order_by(Seminar::id.asc())
        .get()
        .await?;

    let mut seminar_rows = Vec::with_capacity(seminars.len());
    for seminar in &seminars {
        let count = seminar_service::registered_count(seminar.id).await?;
        seminar_rows.push(present::seminar_props(seminar, count));
    }

    Ok(inertia::render(
        "App/Seminar/Index",
        props! {
            tenant => present::tenant_props(&tenant),
            seminars => seminar_rows,
            settings => present::seminar_settings_props(&website),
            entitlement => present::entitlement_props(&entitlement),
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct SeminarForm {
    #[validate(required, max_length(160))]
    title: String,
    #[validate(max_length(2000))]
    description: Option<String>,
    #[validate(max_length(200))]
    location: Option<String>,
    #[validate(required, max_length(64))]
    starts_at: String,
    #[validate(max_length(64))]
    ends_at: Option<String>,
    #[validate(required, min_value(1), max_value(100000))]
    quota: i32,
    #[serde(default)]
    is_open: bool,
}

struct ParsedSeminar {
    title: String,
    description: Option<String>,
    location: Option<String>,
    starts_at: laravel::time::Timestamp,
    ends_at: Option<laravel::time::Timestamp>,
    quota: i32,
    is_open: bool,
}

fn parse_form(form: SeminarForm) -> Result<ParsedSeminar, &'static str> {
    let Some(starts_at) = seminar_service::parse_datetime_input(&form.starts_at) else {
        return Err("Tanggal dan waktu mulai tidak valid.");
    };
    let ends_at = match clean(form.ends_at) {
        Some(value) => match seminar_service::parse_datetime_input(&value) {
            Some(ends_at) => Some(ends_at),
            None => return Err("Tanggal dan waktu selesai tidak valid."),
        },
        None => None,
    };
    if ends_at.is_some_and(|ends_at| ends_at <= starts_at) {
        return Err("Waktu selesai harus setelah waktu mulai.");
    }
    Ok(ParsedSeminar {
        title: form.title.trim().to_owned(),
        description: clean(form.description),
        location: clean(form.location),
        starts_at,
        ends_at,
        quota: form.quota,
        is_open: form.is_open,
    })
}

pub async fn store(auth: Authenticated<User>, Valid(form): Valid<SeminarForm>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    super::guard_editable(&tenant).await?;
    let parsed = match parse_form(form) {
        Ok(parsed) => parsed,
        Err(message) => return super::back_with_error(message),
    };
    create!(Seminar {
        tenant_id: tenant.id,
        title: parsed.title,
        description: parsed.description,
        location: parsed.location,
        starts_at: parsed.starts_at,
        ends_at: parsed.ends_at,
        quota: parsed.quota,
        is_open: parsed.is_open,
    })
    .await?;
    super::back_with_flash("success", "Seminar ditambahkan.")
}

pub async fn update(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<SeminarForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut seminar = own_seminar(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    let parsed = match parse_form(form) {
        Ok(parsed) => parsed,
        Err(message) => return super::back_with_error(message),
    };
    update!(seminar {
        title: parsed.title,
        description: parsed.description,
        location: parsed.location,
        starts_at: parsed.starts_at,
        ends_at: parsed.ends_at,
        quota: parsed.quota,
        is_open: parsed.is_open,
    })
    .await?;
    super::back_with_flash("success", "Seminar tersimpan.")
}

pub async fn destroy(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let seminar = own_seminar(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    seminar.delete().await?;
    super::back_with_flash("success", "Seminar dihapus.")
}

#[laravel::input]
#[validate(authenticated)]
pub struct SettingsForm {
    #[serde(default)]
    seminar_enabled: bool,
    #[serde(default)]
    seminar_bubble_enabled: bool,
    #[validate(max_length(60))]
    seminar_bubble_label: Option<String>,
}

pub async fn update_settings(auth: Authenticated<User>, Valid(form): Valid<SettingsForm>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut website = super::own_website(&tenant).await?;
    super::guard_editable(&tenant).await?;
    let label = clean(form.seminar_bubble_label).unwrap_or_else(|| "Pendaftaran peserta".to_owned());
    update!(website {
        seminar_enabled: form.seminar_enabled,
        seminar_bubble_enabled: form.seminar_bubble_enabled,
        seminar_bubble_label: label,
    })
    .await?;
    super::back_with_flash("success", "Pengaturan seminar tersimpan.")
}

#[laravel::query]
pub struct PesertaQuery {
    pub q: Option<String>,
}

pub async fn peserta(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Query(query): Query<PesertaQuery>,
) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let seminar = own_seminar(&tenant, id).await?;
    let count = seminar_service::registered_count(seminar.id).await?;

    let search = clean(query.q);
    let mut builder = SeminarRegistration::query()
        .filter(SeminarRegistration::seminar_id.eq(seminar.id) & SeminarRegistration::tenant_id.eq(tenant.id));
    if let Some(term) = search.as_deref() {
        builder = builder.filter(
            SeminarRegistration::name.contains(term)
                | SeminarRegistration::business_name.contains(term)
                | SeminarRegistration::email.contains(term)
                | SeminarRegistration::whatsapp.contains(term),
        );
    }
    let registrations = builder
        .order_by(SeminarRegistration::created_at.asc())
        .order_by(SeminarRegistration::id.asc())
        .paginate(25)
        .await?
        .map(|registration| present::seminar_registration_props(&registration));

    Ok(inertia::render(
        "App/Seminar/Peserta",
        props! {
            tenant => present::tenant_props(&tenant),
            seminar => present::seminar_props(&seminar, count),
            registrations => registrations,
            q => search.unwrap_or_default(),
        },
    )
    .into_response())
}

fn csv_field(value: &str) -> String {
    if value.contains([',', '"', '\n', '\r']) {
        format!("\"{}\"", value.replace('"', "\"\""))
    } else {
        value.to_owned()
    }
}

fn csv_row(fields: &[String]) -> String {
    let mut row = fields
        .iter()
        .map(|field| csv_field(field))
        .collect::<Vec<_>>()
        .join(",");
    row.push('\n');
    row
}

pub async fn export(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Download> {
    let tenant = super::own_tenant(&auth).await?;
    let seminar = own_seminar(&tenant, id).await?;

    let registrations = SeminarRegistration::query()
        .filter(SeminarRegistration::seminar_id.eq(seminar.id) & SeminarRegistration::tenant_id.eq(tenant.id))
        .order_by(SeminarRegistration::created_at.asc())
        .order_by(SeminarRegistration::id.asc())
        .get()
        .await?;

    // BOM agar Excel membaca UTF-8 (pola export CSV yang sudah ada).
    let mut csv = String::from("\u{feff}");
    csv.push_str(&csv_row(&[
        "Nama".to_owned(),
        "Usaha".to_owned(),
        "Alamat".to_owned(),
        "WhatsApp".to_owned(),
        "Email".to_owned(),
        "Terdaftar".to_owned(),
    ]));
    for registration in &registrations {
        csv.push_str(&csv_row(&[
            registration.name.clone(),
            registration.business_name.clone(),
            registration.address.clone(),
            registration.whatsapp.clone(),
            registration.email.clone(),
            present::ts(&registration.created_at),
        ]));
    }

    Ok(Download::new(format!("peserta-seminar-{}.csv", seminar.id), csv))
}
