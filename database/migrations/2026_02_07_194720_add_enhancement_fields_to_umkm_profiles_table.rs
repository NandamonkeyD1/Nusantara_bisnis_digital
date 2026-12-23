use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("umkm_profiles", |table| {
            table
                .string("seo_title")
                .nullable()
                .after("alamat_lengkap");
            table.text("seo_description").nullable().after("seo_title");
            table
                .tiny_integer("profile_completion_score")
                .unsigned()
                .default(0)
                .after("seo_description");

            table.index("profile_completion_score").name("idx_completion");
        })
        .await
}
