use laravel::console::{Console, command};

/// Buat varian responsif (480/800/1200) untuk gambar publik yang
/// belum memilikinya. Idempoten dan aman dijalankan kapan pun;
/// renderer hanya memakai varian yang ada di disk.
#[command("images:backfill-variants")]
async fn backfill_variants(console: &mut Console) {
    let report = laravel::task::spawn_blocking(crate::services::images::backfill_all).await;
    match report {
        Ok(report) => {
            console.line(format!(
                "Backfill varian gambar: {} berkas dipindai, {} varian dibuat, {} gagal.",
                report.scanned,
                report.created,
                report.errors.len()
            ));
            for error in report.errors {
                console.line(format!("- {error}"));
            }
        }
        Err(error) => console.line(format!("Backfill varian gambar gagal: {error}")),
    }
}
