use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("tenants", |table| {
            table.id();
            table
                .foreign_id("owner_user_id")
                .unique()
                .references("users")
                .cascade_on_delete();
            table.string("company_name");
            table.string("slug").unique();
            table
                .enumeration("status", ["active", "suspended", "terminated"])
                .default("active");
            table.string("logo_path").nullable();
            table.string("tagline").nullable();
            table.text("description").nullable();
            table.integer("founded_year").nullable();
            table.string("business_category").nullable();
            table.string("address").nullable();
            table.string("city").nullable();
            table.string("province").nullable();
            table.string("postal_code").nullable();
            table.string("country").nullable();
            table.string("phone").nullable();
            table.string("email").nullable();
            table.string("whatsapp").nullable();
            table.string("operating_hours").nullable();
            table.string("maps_url").nullable();
            table.string("photo_path").nullable();
            table.string("custom_domain").nullable().unique();
            table.timestamp("domain_verified_at").nullable();
            table.big_integer("migrated_from_umkm_profile_id").unsigned().nullable();
            table.timestamps();

            table.index("slug");
            table.index("status");
            table.index("custom_domain");
        })
        .await
}
