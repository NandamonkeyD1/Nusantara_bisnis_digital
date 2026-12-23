use laravel::model::create;
use laravel::prelude::*;
use laravel::time::{Timestamp, civil};

use crate::models::{Seminar, SeminarRegistration, Tenant};

/// Zona waktu tenant Indonesia: input datetime-local tanpa offset dari
/// form admin dan tampilan publik sama-sama memakai Asia/Jakarta,
/// sedangkan penyimpanan tetap Timestamp UTC.
pub const TIMEZONE: &str = "Asia/Jakarta";

/// Urai input tanggal-waktu admin. Menerima ISO 8601 dengan offset/Z
/// (mis. hasil `toISOString()` frontend) dan datetime-local naif
/// `YYYY-MM-DDTHH:MM[:SS]` (spasi sebagai pemisah juga diterima) yang
/// ditafsirkan sebagai waktu Asia/Jakarta.
pub fn parse_datetime_input(value: &str) -> Option<Timestamp> {
    let value = value.trim();
    if value.is_empty() {
        return None;
    }
    if let Ok(timestamp) = value.parse::<Timestamp>() {
        return Some(timestamp);
    }
    let normalized = value.replacen(' ', "T", 1);
    let civil = normalized.parse::<civil::DateTime>().ok()?;
    civil.in_tz(TIMEZONE).ok().map(|zoned| zoned.timestamp())
}

/// ISO 8601 UTC untuk props admin (frontend mengonversi ke lokal).
pub fn iso(timestamp: &Timestamp) -> String {
    timestamp.format("%Y-%m-%dT%H:%M:%SZ").to_string()
}

const WEEKDAYS_ID: [&str; 7] = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const MONTHS_ID: [&str; 12] = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
];

/// "Sabtu, 20 Desember 2026 pukul 09.00 WIB" dari Timestamp UTC.
pub fn format_datetime_id(timestamp: &Timestamp) -> String {
    let Ok(zoned) = timestamp.in_tz(TIMEZONE) else {
        return timestamp.format("%d-%m-%Y %H:%M").to_string();
    };
    let weekday = zoned
        .format("%u")
        .parse::<usize>()
        .ok()
        .and_then(|day| WEEKDAYS_ID.get(day.wrapping_sub(1)))
        .copied()
        .unwrap_or("");
    let month = zoned
        .format("%m")
        .parse::<usize>()
        .ok()
        .and_then(|month| MONTHS_ID.get(month.wrapping_sub(1)))
        .copied()
        .unwrap_or("");
    format!(
        "{weekday}, {} {month} {} pukul {} WIB",
        zoned.format("%d").trim_start_matches('0'),
        zoned.format("%Y"),
        zoned.format("%H.%M"),
    )
}

/// Normalisasi nomor WhatsApp untuk perbandingan duplikat: hanya digit,
/// awalan 0 diganti kode negara 62 (0812… == +62812… == 62812…).
pub fn normalize_whatsapp(value: &str) -> String {
    let digits: String = value.chars().filter(char::is_ascii_digit).collect();
    match digits.strip_prefix('0') {
        Some(rest) => format!("62{rest}"),
        None => digits,
    }
}

/// Nomor WhatsApp yang masuk akal: 9–15 digit setelah normalisasi dan
/// hanya berisi digit/spasi/+/-/( ) pada input aslinya.
pub fn valid_whatsapp(value: &str) -> bool {
    let trimmed = value.trim();
    if trimmed.is_empty()
        || !trimmed
            .chars()
            .all(|ch| ch.is_ascii_digit() || matches!(ch, '+' | ' ' | '-' | '(' | ')' | '.'))
    {
        return false;
    }
    let normalized = normalize_whatsapp(trimmed);
    (11..=15).contains(&normalized.len()) && normalized.starts_with("62")
}

pub async fn registered_count(seminar_id: u64) -> laravel::Result<u64> {
    SeminarRegistration::query()
        .filter(SeminarRegistration::seminar_id.eq(seminar_id))
        .count()
        .await
}

/// Seminar tenant yang terbuka dan belum mulai, urut waktu mulai.
pub async fn open_upcoming(tenant_id: u64) -> laravel::Result<Vec<Seminar>> {
    Seminar::query()
        .filter(
            Seminar::tenant_id.eq(tenant_id)
                & Seminar::is_open.eq(true)
                & Seminar::starts_at.gt(laravel::now().timestamp()),
        )
        .order_by(Seminar::starts_at.asc())
        .order_by(Seminar::id.asc())
        .get()
        .await
}

pub async fn has_open_upcoming(tenant_id: u64) -> laravel::Result<bool> {
    Ok(Seminar::query()
        .filter(
            Seminar::tenant_id.eq(tenant_id)
                & Seminar::is_open.eq(true)
                & Seminar::starts_at.gt(laravel::now().timestamp()),
        )
        .count()
        .await?
        > 0)
}

pub struct RegistrationInput {
    pub name: String,
    pub business_name: String,
    pub address: String,
    pub whatsapp: String,
    pub email: String,
}

pub enum RegistrationOutcome {
    Created(Box<SeminarRegistration>),
    /// Seminar ditutup tenant atau sudah mulai.
    Closed,
    /// Kuota peserta sudah penuh.
    Full,
    /// Email atau nomor WhatsApp sudah terdaftar di seminar ini.
    Duplicate,
}

/// Daftarkan peserta dengan guard kuota/duplikat yang aman dari balapan:
/// baris seminar dikunci (`lock_for_update`) selama transaksi sehingga
/// pendaftaran bersamaan untuk seminar yang sama terserialisasi, lalu
/// status buka, kuota, dan duplikat diperiksa ulang di dalam kunci.
pub async fn register(
    tenant: &Tenant,
    seminar_id: u64,
    input: RegistrationInput,
) -> laravel::Result<RegistrationOutcome> {
    let tenant_id = tenant.id;
    laravel::db::transaction(async move |_tx| {
        let Some(seminar) = Seminar::query()
            .filter(Seminar::id.eq(seminar_id) & Seminar::tenant_id.eq(tenant_id))
            .lock_for_update()
            .first()
            .await?
        else {
            return Ok(RegistrationOutcome::Closed);
        };

        if !seminar.accepts_registrations() {
            return Ok(RegistrationOutcome::Closed);
        }

        let existing = SeminarRegistration::query()
            .filter(SeminarRegistration::seminar_id.eq(seminar.id))
            .get()
            .await?;

        if seminar.is_full(existing.len() as u64) {
            return Ok(RegistrationOutcome::Full);
        }

        let whatsapp = normalize_whatsapp(&input.whatsapp);
        let duplicate = existing
            .iter()
            .any(|row| row.email == input.email || normalize_whatsapp(&row.whatsapp) == whatsapp);
        if duplicate {
            return Ok(RegistrationOutcome::Duplicate);
        }

        let registration = create!(SeminarRegistration {
            tenant_id,
            seminar_id: seminar.id,
            name: input.name,
            business_name: input.business_name,
            address: input.address,
            whatsapp: input.whatsapp,
            email: input.email,
        })
        .await?;

        Ok(RegistrationOutcome::Created(Box::new(registration)))
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::{format_datetime_id, normalize_whatsapp, parse_datetime_input, valid_whatsapp};

    #[test]
    fn parses_iso_and_datetime_local_as_jakarta() {
        let iso = parse_datetime_input("2026-12-20T02:00:00Z").expect("iso");
        let local = parse_datetime_input("2026-12-20T09:00").expect("local");
        let local_seconds = parse_datetime_input("2026-12-20 09:00:00").expect("local seconds");
        assert_eq!(iso, local);
        assert_eq!(iso, local_seconds);
        assert!(parse_datetime_input("bukan tanggal").is_none());
        assert!(parse_datetime_input("").is_none());
    }

    #[test]
    fn formats_indonesian_datetime() {
        // 20 Desember 2026 adalah hari Minggu.
        let at = parse_datetime_input("2026-12-20T09:00").expect("local");
        assert_eq!(format_datetime_id(&at), "Minggu, 20 Desember 2026 pukul 09.00 WIB");
    }

    #[test]
    fn whatsapp_normalization_and_validation() {
        assert_eq!(normalize_whatsapp("0812-3456-7890"), "6281234567890");
        assert_eq!(normalize_whatsapp("+62 812 3456 7890"), "6281234567890");
        assert!(valid_whatsapp("081234567890"));
        assert!(valid_whatsapp("+6281234567890"));
        assert!(!valid_whatsapp("12345"));
        assert!(!valid_whatsapp("bukan nomor"));
        assert!(!valid_whatsapp(""));
    }
}
