use laravel::db::AnyTransaction;

/// Keputusan produk 8 Des 2026:
/// - A1: sisa hari trial menjadi kredit hari saat upgrade berbayar.
///   `trial_credit_days` menyimpan kredit yang dijanjikan di invoice dan
///   yang benar-benar diterapkan di subscription.
/// - C1: verifikasi email ditegakkan untuk publish + checkout. Akun yang
///   sudah ada sebelum penegakan ditandai terverifikasi agar tidak
///   terkunci dari websitenya sendiri.
pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("subscriptions", |table| {
            table.integer("trial_credit_days").default(0);
        })
        .await?;
    tx.schema()
        .alter("invoices", |table| {
            table.integer("trial_credit_days").default(0);
        })
        .await?;
    tx.query("UPDATE users SET email_verified_at = CURRENT_TIMESTAMP WHERE email_verified_at IS NULL")
        .statement()
        .await?;
    Ok(())
}
