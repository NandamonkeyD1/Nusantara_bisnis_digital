use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("profile_flags", |table| {
            table.id();
            table
                .foreign_id("umkm_profile_id")
                .references("umkm_profiles")
                .cascade_on_delete();
            table
                .foreign_id("admin_user_id")
                .references("users")
                .cascade_on_delete();
            table.enumeration(
                "flag_type",
                ["inappropriate", "duplicate", "incomplete", "quality"],
            );
            table.text("reason").nullable();
            table
                .enumeration("status", ["active", "resolved", "dismissed"])
                .default("active");
            table.timestamp("resolved_at").nullable();
            table.timestamps();

            table.index("umkm_profile_id").name("idx_profile");
            table.index("status").name("idx_status");
            table.index("created_at").name("idx_created");
        })
        .await
}
