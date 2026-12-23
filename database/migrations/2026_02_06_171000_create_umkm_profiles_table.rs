use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("umkm_profiles", |table| {
            table.id();
            table
                .foreign_id("user_id")
                .unique()
                .constrained()
                .cascade_on_delete();
            table.string("nama_usaha");
            table.string("slug").unique();
            table
                .foreign_id("kategori_id")
                .references("categories")
                .restrict_on_delete();
            table
                .foreign_id("kecamatan_id")
                .references("districts")
                .restrict_on_delete();
            table.text("deskripsi");
            table.string("whatsapp").length(20);
            table.string("logo_path").nullable();
            table.json("photos").nullable();
            table.boolean("is_published").default(false);
            table.timestamps();

            table.index("slug");
            table.index("is_published");
            table.index("kategori_id");
            table.index("kecamatan_id");
            table.full_text(["nama_usaha"]);
        })
        .await
}
