use laravel::cache;
use laravel::http::client;
use laravel::prelude::*;
use serde::{Deserialize, Serialize};

const NOMINATIM_URL: &str = "https://nominatim.openstreetmap.org/search";
const USER_AGENT: &str = "NovaDex-Platform/1.0 (Salatiga UMKM Directory)";
const LAST_REQUEST_KEY: &str = "geocoding:last_request";

// Salatiga area bounds (PHP GeocodingService::SALATIGA_BOUNDS).
const MIN_LAT: f64 = -7.8;
const MAX_LAT: f64 = -7.3;
const MIN_LNG: f64 = 110.3;
const MAX_LNG: f64 = 110.7;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct GeocodeResult {
    pub lat: f64,
    pub lng: f64,
    pub display_name: String,
}

#[derive(Deserialize)]
struct NominatimHit {
    lat: String,
    lon: String,
    display_name: Option<String>,
}

fn cache_key(address: &str) -> String {
    // FNV-1a over the normalized address: stable across restarts, like
    // the PHP md5 key (exact key compatibility is not needed).
    let normalized = address.trim().to_lowercase();
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in normalized.bytes() {
        hash ^= u64::from(byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    format!("geocoding:{hash:016x}")
}

fn is_within_salatiga(lat: f64, lng: f64) -> bool {
    (MIN_LAT..=MAX_LAT).contains(&lat) && (MIN_LNG..=MAX_LNG).contains(&lng)
}

fn now_millis() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |duration| duration.as_millis() as i64)
}

/// Nominatim allows at most one request per second; track the last
/// request time in cache and sleep for the remainder, as PHP does.
async fn respect_rate_limit() -> laravel::Result<()> {
    let last: i64 = cache::get(LAST_REQUEST_KEY).await?.unwrap_or(0);
    let elapsed = now_millis() - last;

    if elapsed < 1000 {
        tokio::time::sleep(std::time::Duration::from_millis((1000 - elapsed) as u64)).await;
    }

    cache::put(LAST_REQUEST_KEY, now_millis(), 60.seconds()).await?;

    Ok(())
}

pub async fn geocode(address: &str) -> laravel::Result<Option<GeocodeResult>> {
    if address.trim().is_empty() {
        return Ok(None);
    }

    let key = cache_key(address);

    if let Some(cached) = cache::get::<GeocodeResult>(&key).await? {
        return Ok(Some(cached));
    }

    respect_rate_limit().await?;

    let response = client::get(NOMINATIM_URL)
        .header("user-agent", USER_AGENT)
        .query([
            ("format", "json"),
            ("q", &format!("{address}, Salatiga, Indonesia")),
            ("limit", "1"),
            ("addressdetails", "1"),
        ])
        .timeout(10.seconds())
        .await;

    let response = match response {
        Ok(response) if response.successful() => response,
        _ => return Ok(None),
    };

    let hits: Vec<NominatimHit> = match response.json() {
        Ok(hits) => hits,
        Err(_) => return Ok(None),
    };

    let Some(hit) = hits.into_iter().next() else {
        return Ok(None);
    };

    let (Ok(lat), Ok(lng)) = (hit.lat.parse::<f64>(), hit.lon.parse::<f64>()) else {
        return Ok(None);
    };

    if !is_within_salatiga(lat, lng) {
        return Ok(None);
    }

    let result = GeocodeResult {
        lat,
        lng,
        display_name: hit.display_name.unwrap_or_else(|| address.to_owned()),
    };

    // Successful results are cached for 7 days (PHP CACHE_DURATION).
    // PHP also writes negative results, but reads them back as cache
    // misses, so negatives are effectively uncached there too.
    cache::put(&key, &result, 7.days()).await?;

    Ok(Some(result))
}
