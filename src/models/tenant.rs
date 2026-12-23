use laravel::model::{BelongsTo, Faker, HasMany, HasOne, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{ContactMessage, Notification, Page, Seminar, Subscription, TenantAddon, User, Website};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum TenantStatus {
    Active,
    Suspended,
    Terminated,
}

impl TenantStatus {
    pub fn value(self) -> &'static str {
        match self {
            TenantStatus::Active => "active",
            TenantStatus::Suspended => "suspended",
            TenantStatus::Terminated => "terminated",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            TenantStatus::Active => "Aktif",
            TenantStatus::Suspended => "Ditangguhkan",
            TenantStatus::Terminated => "Diakhiri",
        }
    }
}

#[model]
pub struct Tenant {
    pub id: u64,
    pub owner_user_id: u64,
    pub company_name: String,
    pub slug: String,
    #[default]
    pub status: TenantStatus,
    pub logo_path: Option<String>,
    pub tagline: Option<String>,
    pub description: Option<String>,
    pub founded_year: Option<i32>,
    pub business_category: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub province: Option<String>,
    pub postal_code: Option<String>,
    pub country: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub whatsapp: Option<String>,
    pub operating_hours: Option<String>,
    pub maps_url: Option<String>,
    pub photo_path: Option<String>,
    pub custom_domain: Option<String>,
    pub domain_verified_at: Option<Timestamp>,
    pub migrated_from_umkm_profile_id: Option<u64>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to(foreign_key = "owner_user_id")]
    pub owner: BelongsTo<User>,

    #[has_one]
    pub website: HasOne<Option<Website>>,

    #[has_many]
    pub subscriptions: HasMany<Subscription>,

    #[has_many]
    pub tenant_addons: HasMany<TenantAddon>,

    #[has_many]
    pub pages: HasMany<Page>,

    #[has_many]
    pub contact_messages: HasMany<ContactMessage>,

    #[has_many]
    pub notifications: HasMany<Notification>,

    #[has_many]
    pub seminars: HasMany<Seminar>,
}

impl Tenant {
    pub fn is_active(&self) -> bool {
        self.status == TenantStatus::Active
    }

    pub fn site_path(&self) -> String {
        format!("/s/{}", self.slug)
    }

    pub fn whatsapp_link(&self) -> Option<String> {
        let whatsapp = self.whatsapp.as_deref().filter(|value| !value.trim().is_empty())?;
        Some(crate::models::whatsapp_link_for(whatsapp))
    }

    pub fn maps_embed_url(&self) -> Option<String> {
        if let Some(url) = self.maps_url.as_deref().map(str::trim).filter(|value| !value.is_empty()) {
            if url.contains("/maps/embed") || url.contains("output=embed") {
                return Some(url.to_owned());
            }
            // URL Google Maps penuh (mis. .../maps?q=-7.32,110.50): ambil
            // nilai q-nya saja. Meng-encode seluruh URL sebagai q membuat
            // peta menampilkan dunia, bukan lokasi tenant.
            if url.starts_with("http://") || url.starts_with("https://") {
                if let Some(query) = extract_maps_query(url) {
                    return Some(format!(
                        "https://www.google.com/maps?q={}&output=embed",
                        urlencoding(&query)
                    ));
                }
                // Tautan pendek (maps.app.goo.gl) tidak bisa diurai:
                // pakai alamat bila ada, selain itu tanpa embed.
                if let Some(address) = self.full_address() {
                    return Some(format!(
                        "https://www.google.com/maps?q={}&output=embed",
                        urlencoding(&address)
                    ));
                }
                return None;
            }
            // Teks bebas / koordinat mentah: perlakukan sebagai query.
            return Some(format!(
                "https://www.google.com/maps?q={}&output=embed",
                urlencoding(url)
            ));
        }

        let address = self.full_address()?;
        Some(format!(
            "https://www.google.com/maps?q={}&output=embed",
            urlencoding(&address)
        ))
    }

    pub fn maps_open_url(&self) -> Option<String> {
        if let Some(url) = self.maps_url.as_deref().filter(|value| !value.trim().is_empty()) {
            return Some(url.to_owned());
        }
        let address = self.full_address()?;
        Some(format!("https://www.google.com/maps/search/?api=1&query={}", urlencoding(&address)))
    }

    pub fn maps_directions_url(&self) -> Option<String> {
        let address = self.full_address().or_else(|| self.maps_url.clone())?;
        Some(format!(
            "https://www.google.com/maps/dir/?api=1&destination={}",
            urlencoding(&address)
        ))
    }

    pub fn full_address(&self) -> Option<String> {
        let parts: Vec<&str> = [
            self.address.as_deref(),
            self.city.as_deref(),
            self.province.as_deref(),
            self.postal_code.as_deref(),
            self.country.as_deref(),
        ]
        .into_iter()
        .flatten()
        .map(str::trim)
        .filter(|part| !part.is_empty())
        .collect();

        if parts.is_empty() {
            None
        } else {
            Some(parts.join(", "))
        }
    }
}

/// Ambil nilai parameter `q` (atau `query`/`ll`/`center`) dari URL
/// Google Maps dan decode persen-encoding-nya. None bila tidak ada.
fn extract_maps_query(url: &str) -> Option<String> {
    let query_string = url.split('?').nth(1)?;
    for pair in query_string.split('&') {
        let (key, value) = pair.split_once('=')?;
        if matches!(key, "q" | "query" | "ll" | "center") && !value.is_empty() {
            return Some(urldecoding(value));
        }
    }
    None
}

fn urldecoding(value: &str) -> String {
    let bytes = value.as_bytes();
    let mut decoded = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        match bytes[index] {
            b'+' => {
                decoded.push(b' ');
                index += 1;
            }
            b'%' if index + 2 < bytes.len() => {
                let hex = std::str::from_utf8(&bytes[index + 1..index + 3]).unwrap_or("");
                match u8::from_str_radix(hex, 16) {
                    Ok(byte) => {
                        decoded.push(byte);
                        index += 3;
                    }
                    Err(_) => {
                        decoded.push(bytes[index]);
                        index += 1;
                    }
                }
            }
            byte => {
                decoded.push(byte);
                index += 1;
            }
        }
    }
    String::from_utf8_lossy(&decoded).into_owned()
}

pub fn urlencoding(value: &str) -> String {
    let mut encoded = String::with_capacity(value.len());
    for byte in value.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => encoded.push(byte as char),
            b' ' => encoded.push('+'),
            _ => encoded.push_str(&format!("%{byte:02X}")),
        }
    }
    encoded
}

#[factory(Tenant)]
pub struct TenantFactory;

impl TenantFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Tenant> {
        let name = fake.company();
        create!(Tenant {
            owner: User::factory(),
            company_name: name.clone(),
            slug: crate::services::slug::slugify(&name),
            status: TenantStatus::Active,
        })
    }
}
