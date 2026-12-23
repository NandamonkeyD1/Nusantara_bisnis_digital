export type AuthUser = {
    id: number;
    name: string;
    email: string;
    role: 'umkm' | 'admin' | 'super_admin';
    home_path: string;
    website_label: string;
    website_href: string;
    tenant_slug: string | null;
    company_name: string | null;
    subscription_state: string | null;
    subscription_label: string | null;
    notifications_unread: number;
    messages_unread: number;
    invoices_waiting: number;
    email_verified: boolean;
    email_verification_required: boolean;
    email_delivery_configured: boolean;
};

export type MenuNavItem = {
    key: string;
    label: string;
    path: string;
    icon: string | null;
    group_label: string | null;
};

export type SharedProps = {
    name: string;
    auth: { user: AuthUser | null };
    menus: MenuNavItem[];
    status?: string | null;
};

export type Category = {
    id: number;
    nama_kategori: string;
    slug: string;
    icon: string | null;
    created_at: string;
    updated_at: string;
    umkm_profiles_count?: number;
};

export type District = {
    id: number;
    nama_kecamatan: string;
    latitude: string | null;
    longitude: string | null;
    created_at: string;
    updated_at: string;
    umkm_profiles_count?: number;
};

export type UmkmCardData = {
    id: number;
    nama_usaha: string;
    slug: string;
    kategori_id: number;
    kecamatan_id: number;
    category_name: string;
    district_name: string;
    logo_url: string | null;
    initials: string;
    excerpt: string;
    latitude: string | null;
    longitude: string | null;
};

export type PhotoItem = {
    url: string;
    alt: string;
};

export type UmkmDetailData = {
    id: number;
    nama_usaha: string;
    slug: string;
    kategori_id: number;
    kecamatan_id: number;
    category_name: string;
    district_name: string;
    deskripsi: string;
    whatsapp: string;
    whatsapp_link: string;
    logo_url: string | null;
    logo_alt: string;
    placeholder: string;
    photos: PhotoItem[];
    latitude: string | null;
    longitude: string | null;
    alamat_lengkap: string | null;
    google_maps_link: string | null;
    seo_title: string | null;
    seo_description: string | null;
};

export type MapUmkmData = {
    id: number;
    nama_usaha: string;
    slug: string;
    kategori_id: number;
    kecamatan_id: number;
    category_name: string;
    district_name: string;
    district_latitude: string | null;
    district_longitude: string | null;
    latitude: string | null;
    longitude: string | null;
    logo_url: string | null;
    initials: string;
};

export type PaginatorLink = {
    url: string | null;
    label: string;
    active: boolean;
};

export type Paginator<T> = {
    data: T[];
    links: PaginatorLink[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    first_page_url: string | null;
    last_page_url: string | null;
    next_page_url: string | null;
    prev_page_url: string | null;
};

/* Category glyphs live in components/CategoryIcon.tsx (heroicons via Astryx Icon). */

// ---------------------------------------------------------------------------
// Nusantara Bisnis Digital (BND) types — mirror src/http/handlers/app/present.rs
// ---------------------------------------------------------------------------

export type BndTenant = {
    id: number;
    company_name: string;
    slug: string;
    site_path: string;
    logo_url: string | null;
    tagline: string | null;
    description: string | null;
    founded_year: number | null;
    business_category: string | null;
    address: string | null;
    city: string | null;
    province: string | null;
    postal_code: string | null;
    country: string | null;
    phone: string | null;
    email: string | null;
    whatsapp: string | null;
    operating_hours: string | null;
    maps_url: string | null;
    photo_url: string | null;
    custom_domain: string | null;
    domain_verified: boolean;
    status: string;
};

export type BndWebsite = {
    id: number;
    template_id: number;
    template_slug: string;
    is_published: boolean;
    published_at: string | null;
    primary_color: string | null;
    secondary_color: string | null;
    resolved_primary_color: string;
    resolved_secondary_color: string;
    font_family: string;
    default_theme_mode: 'auto' | 'light' | 'dark';
    hero_title: string | null;
    hero_subtitle: string | null;
    hero_image_url: string | null;
    hero_cta_label: string | null;
    hero_cta_url: string | null;
    banner_text: string | null;
    meta_title: string | null;
    meta_description: string | null;
    og_image_url: string | null;
};

export type BndDemoItem = {
    title: string;
    description: string;
    price: string;
};

export type BndDemoStat = {
    value: string;
    label: string;
};

/** Konten demo showcase landing — dibaca dari data tenant demo yang sama dengan situs tenantnya. */
export type BndDemoContent = {
    company_name: string;
    slug: string;
    site_path: string;
    domain: string;
    headline: string;
    subcopy: string;
    eyebrow: string;
    city: string;
    hours: string;
    address: string;
    rating_value: string;
    rating_label: string;
    menu: BndDemoItem[];
    services: BndDemoItem[];
    stats: BndDemoStat[];
    testimonial: { quote: string; name: string };
    /** Label turunan personalisasi jury11 (client-only); absen pada
     * demo server sehingga mock memakai label bawaan persis. */
    cta_label?: string;
    wa_label?: string;
    catalog_label?: string;
    /** Adegan ilustrasi pratinjau jury13 (client-only, diturunkan
     * dari jenis usaha); absen pada demo server = kuliner. */
    scene?: string;
};

export type BndTemplate = {
    id: number;
    slug: string;
    name: string;
    description: string | null;
    tier: string;
    tier_label: string;
    default_primary_color: string;
    default_secondary_color: string;
    is_active: boolean;
    accessible: boolean;
};

export type BndQuotaRow = {
    key: string;
    label: string;
    used: number;
    limit: number;
};

export type BndEntitlement = {
    state: string;
    state_label: string;
    can_edit: boolean;
    website_online: boolean;
    package_name: string | null;
    package_slug: string | null;
    ends_at: string | null;
    trial_ends_at: string | null;
    quotas: BndQuotaRow[];
    features: string[];
    template_tier: string;
};

export type BndPackageFeatures = {
    custom_color: boolean;
    custom_font: boolean;
    custom_domain: boolean;
    per_page_seo: boolean;
    open_graph: boolean;
    sitemap: boolean;
    page_slug: boolean;
    redirects: boolean;
    remove_branding: boolean;
    priority_support: boolean;
    custom_banner: boolean;
    premium_hero: boolean;
    template_tier: string;
};

export type BndPackage = {
    id: number;
    slug: string;
    name: string;
    tagline: string | null;
    price_1m: number;
    price_3m: number;
    price_6m: number;
    price_12m: number;
    price_1m_label: string;
    price_3m_label: string;
    price_6m_label: string;
    price_12m_label: string;
    max_pages: number;
    max_services: number;
    max_products: number;
    max_portfolios: number;
    max_galleries: number;
    max_testimonials: number;
    max_articles: number;
    max_sections: number;
    features: string[];
    feature_flags: BndPackageFeatures;
    is_active: boolean;
    sort_order: number;
};

export type BndAddon = {
    id: number;
    slug: string;
    name: string;
    description: string | null;
    category: string;
    category_label: string;
    kind: string;
    quota_key: string | null;
    quota_amount: number;
    feature_key: string | null;
    compatible_package_slugs: string[] | null;
    price_monthly: number | null;
    price_yearly: number | null;
    price_one_time: number | null;
    price_monthly_label: string | null;
    price_yearly_label: string | null;
    price_one_time_label: string | null;
    is_active: boolean;
    is_sellable: boolean;
    sort_order: number;
};

export type BndTenantAddon = {
    id: number;
    addon_name: string;
    starts_at: string | null;
    ends_at: string | null;
    is_active: boolean;
};

export type BndSubscription = {
    id: number;
    package_name: string;
    status: string;
    status_label: string;
    source: string;
    period_months: number;
    price_snapshot: number;
    price_label: string;
    starts_at: string | null;
    ends_at: string | null;
    trial_ends_at: string | null;
    trial_credit_days: number;
};

export type BndInvoiceItem = {
    id: number;
    kind: string;
    description: string;
    quantity: number;
    period_months: number;
    unit_price: number;
    unit_price_label: string;
    total: number;
    total_label: string;
};

export type BndInvoice = {
    id: number;
    number: string;
    status: string;
    status_label: string;
    total: number;
    total_label: string;
    due_at: string | null;
    proof_url: string | null;
    proof_is_image: boolean;
    rejection_reason: string | null;
    verified_at: string | null;
    created_at: string | null;
    company_name: string | null;
    trial_credit_days: number;
    items: BndInvoiceItem[];
};

export type BndProfessionalService = {
    id: number;
    slug: string;
    name: string;
    description: string | null;
    price: number;
    price_label: string;
    is_active: boolean;
};

export type BndServiceOrder = {
    id: number;
    service_name: string;
    status: string;
    status_label: string;
    notes: string | null;
    created_at: string | null;
};

export type BndPage = {
    id: number;
    type: string;
    type_label: string;
    title: string;
    slug: string;
    path: string;
    sort_order: number;
    is_active: boolean;
    is_indexable: boolean;
    meta_title: string | null;
    meta_description: string | null;
    og_title: string | null;
    og_description: string | null;
    body: string | null;
    section_count: number;
};

export type BndSection = {
    id: number;
    page_id: number;
    type: string;
    type_label: string;
    title: string | null;
    subtitle: string | null;
    body: string | null;
    image_url: string | null;
    sort_order: number;
    is_active: boolean;
};

export type BndService = {
    id: number;
    name: string;
    description: string | null;
    image_url: string | null;
    sort_order: number;
    is_active: boolean;
};

export type BndProduct = {
    id: number;
    name: string;
    description: string | null;
    image_url: string | null;
    category: string | null;
    price_label: string | null;
    sort_order: number;
    is_active: boolean;
};

export type BndPortfolio = {
    id: number;
    title: string;
    description: string | null;
    image_url: string | null;
    category: string | null;
    sort_order: number;
    is_active: boolean;
};

export type BndGallery = {
    id: number;
    image_url: string;
    title: string | null;
    alt_text: string | null;
    sort_order: number;
};

export type BndTestimonial = {
    id: number;
    name: string;
    content: string;
    rating: number;
    photo_url: string | null;
    sort_order: number;
    is_published: boolean;
};

export type BndArticle = {
    id: number;
    title: string;
    slug: string;
    excerpt: string | null;
    body: string;
    image_url: string | null;
    meta_title: string | null;
    meta_description: string | null;
    is_published: boolean;
    published_at: string | null;
    created_at: string | null;
};

export type BndContactMessage = {
    id: number;
    name: string;
    email: string | null;
    phone: string | null;
    message: string;
    is_read: boolean;
    created_at: string | null;
};

export type BndNotification = {
    id: number;
    title: string;
    body: string;
    link: string | null;
    is_read: boolean;
    created_at: string | null;
};

export type BndSeminar = {
    id: number;
    title: string;
    description: string | null;
    location: string | null;
    starts_at: string;
    ends_at: string | null;
    quota: number;
    is_open: boolean;
    registered_count: number;
    remaining: number;
    is_full: boolean;
};

export type BndSeminarRegistration = {
    id: number;
    seminar_id: number;
    name: string;
    business_name: string;
    address: string;
    whatsapp: string;
    email: string;
    created_at: string;
};

export type BndSeminarSettings = {
    seminar_enabled: boolean;
    seminar_bubble_enabled: boolean;
    seminar_bubble_label: string;
};
