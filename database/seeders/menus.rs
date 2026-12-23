use laravel::db::seeder;

#[seeder]
pub async fn menus() -> laravel::Result<()> {
    crate::services::menus::seed_menus().await
}
