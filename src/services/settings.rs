use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::PlatformSetting;

/// Platform settings are DB-backed key/value rows so Super Admin can tune
/// trial length, grace period, and the central WhatsApp number without a
/// code change. Missing rows fall back to the spec defaults.
pub const DEFAULT_TRIAL_DAYS: i64 = 7;
pub const DEFAULT_GRACE_DAYS: i64 = 7;
pub const DEFAULT_INVOICE_DUE_DAYS: i64 = 3;

pub async fn get(key: &str) -> laravel::Result<Option<String>> {
    let row = PlatformSetting::query()
        .filter(PlatformSetting::key.eq(key))
        .first()
        .await?;
    Ok(row.and_then(|row| row.value))
}

pub async fn set(key: &str, value: &str) -> laravel::Result<()> {
    let existing = PlatformSetting::query()
        .filter(PlatformSetting::key.eq(key))
        .first()
        .await?;

    match existing {
        Some(mut row) => {
            update!(row {
                value: Some(value.to_owned())
            })
            .await?;
        }
        None => {
            create!(PlatformSetting {
                key: key.to_owned(),
                value: Some(value.to_owned()),
            })
            .await?;
        }
    }
    Ok(())
}

pub async fn get_i64(key: &str, default: i64) -> laravel::Result<i64> {
    Ok(get(key)
        .await?
        .and_then(|value| value.trim().parse::<i64>().ok())
        .unwrap_or(default))
}

pub async fn get_bool(key: &str, default: bool) -> laravel::Result<bool> {
    Ok(match get(key).await?.as_deref().map(str::trim) {
        Some("1") | Some("true") | Some("on") => true,
        Some("0") | Some("false") | Some("off") => false,
        _ => default,
    })
}

/// Penegakan verifikasi email (keputusan C1): akun baru wajib verifikasi
/// sebelum publish + checkout. Default aktif; Super Admin dapat
/// melonggarkannya dari Pengaturan Platform tanpa deploy.
pub async fn require_email_verification() -> laravel::Result<bool> {
    get_bool("require_email_verification", true).await
}

pub async fn trial_days() -> laravel::Result<i64> {
    get_i64("trial_days", DEFAULT_TRIAL_DAYS).await
}

pub async fn grace_days() -> laravel::Result<i64> {
    get_i64("grace_days", DEFAULT_GRACE_DAYS).await
}

pub async fn invoice_due_days() -> laravel::Result<i64> {
    get_i64("invoice_due_days", DEFAULT_INVOICE_DUE_DAYS).await
}

/// Apakah transport email benar-benar mengirim keluar. MAIL_MAILER=log/array
/// hanya menulis ke log/memori — link verifikasi tidak pernah sampai ke user,
/// jadi UI tidak boleh mengklaim "link sudah dikirim" dalam keadaan itu.
pub fn mailer_delivers(mailer: Option<&str>) -> bool {
    !matches!(
        mailer.map(str::trim).map(str::to_ascii_lowercase).as_deref(),
        None | Some("" | "log" | "array")
    )
}

pub fn email_delivery_configured() -> bool {
    mailer_delivers(std::env::var("MAIL_MAILER").ok().as_deref())
}

pub async fn wa_center_number() -> laravel::Result<String> {
    Ok(get("wa_center_number").await?.unwrap_or_default())
}

pub async fn wa_center_link(message: &str) -> laravel::Result<Option<String>> {
    let number = wa_center_number().await?;
    let digits: String = number.chars().filter(char::is_ascii_digit).collect();
    if digits.is_empty() {
        return Ok(None);
    }
    let international = if let Some(rest) = digits.strip_prefix('0') {
        format!("62{rest}")
    } else {
        digits
    };
    Ok(Some(format!(
        "https://wa.me/{international}?text={}",
        crate::models::urlencoding(message)
    )))
}

pub async fn all() -> laravel::Result<Vec<PlatformSetting>> {
    PlatformSetting::query()
        .order_by(PlatformSetting::key.asc())
        .get()
        .await
}

#[cfg(test)]
mod tests {
    use super::mailer_delivers;

    #[test]
    fn log_and_array_mailers_do_not_deliver() {
        assert!(!mailer_delivers(None));
        assert!(!mailer_delivers(Some("")));
        assert!(!mailer_delivers(Some("log")));
        assert!(!mailer_delivers(Some(" LOG ")));
        assert!(!mailer_delivers(Some("array")));
        assert!(mailer_delivers(Some("resend")));
        assert!(mailer_delivers(Some("ses")));
        assert!(mailer_delivers(Some("smtp")));
    }
}
