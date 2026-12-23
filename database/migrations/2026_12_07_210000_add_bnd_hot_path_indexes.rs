use laravel::db::AnyTransaction;

/// Indeks komposit untuk jalur panas BND di PostgreSQL:
/// renderer situs tenant (halaman/section/konten aktif terurut),
/// daftar invoice tenant + antrean verifikasi Super Admin,
/// langganan aktif per tenant, notifikasi & pesan belum dibaca.
pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("pages", |table| {
            table.index(["tenant_id", "is_active", "sort_order"]);
        })
        .await?;
    tx.schema()
        .alter("sections", |table| {
            table.index(["page_id", "is_active", "sort_order"]);
        })
        .await?;
    tx.schema()
        .alter("services", |table| {
            table.index(["tenant_id", "is_active", "sort_order"]);
        })
        .await?;
    tx.schema()
        .alter("galleries", |table| {
            table.index(["tenant_id", "sort_order"]);
        })
        .await?;
    tx.schema()
        .alter("portfolios", |table| {
            table.index(["tenant_id", "is_active", "sort_order"]);
        })
        .await?;
    tx.schema()
        .alter("testimonials", |table| {
            table.index(["tenant_id", "is_published", "sort_order"]);
        })
        .await?;
    tx.schema()
        .alter("articles", |table| {
            table.index(["tenant_id", "is_published", "published_at"]);
        })
        .await?;
    tx.schema()
        .alter("invoices", |table| {
            table.index(["tenant_id", "created_at"]);
            table.index(["status", "created_at"]);
        })
        .await?;
    tx.schema()
        .alter("subscriptions", |table| {
            table.index(["tenant_id", "status"]);
        })
        .await?;
    tx.schema()
        .alter("notifications", |table| {
            table.index(["user_id", "is_read", "created_at"]);
        })
        .await?;
    tx.schema()
        .alter("contact_messages", |table| {
            table.index(["tenant_id", "is_read", "created_at"]);
        })
        .await?;
    tx.schema()
        .alter("websites", |table| {
            table.index(["tenant_id", "is_published"]);
        })
        .await
}
