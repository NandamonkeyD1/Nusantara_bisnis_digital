# Kontrak Frontend BisnisNusantaraDigital (BND)

Backend sudah selesai & ter-commit (d69127c). Tugas frontend: buat halaman Inertia
React sesuai props di bawah. JANGAN ubah backend. JANGAN ubah types.ts (tipe BND
sudah lengkap di sana: BndTenant, BndWebsite, BndTemplate, BndEntitlement,
BndPackage, BndAddon, BndTenantAddon, BndSubscription, BndInvoice,
BndProfessionalService, BndServiceOrder, BndPage, BndSection, BndService,
BndPortfolio, BndGallery, BndTestimonial, BndArticle, BndContactMessage,
BndNotification, Paginator<T>, SharedProps).

## House rules (WAJIB, dari AGENTS.md)
- Astryx 0.7.19. Mulai dari pola halaman existing (lihat pages/SuperAdmin/Users/Index.tsx
  dan pages/Auth/Register.tsx). Komponen dari `@astryxdesign/core/<Name>`.
- NO raw `<div>`/`<span>` untuk layout — pakai Stack/Grid/Section/Card/Table dll.
  (span kecil untuk teks inline masih dipakai di BrandLogo; hindari div layout.)
- NO raw hex / arbitrary values (bg-[#fff], p-[13px]). Pakai token classes yang
  sudah ada: bg-dawn, text-ink, text-accent-text, border-line, bg-surface,
  text-on-dawn, text-on-hero, bg-surface-muted (cek pemakaian di halaman lama
  via git show HEAD~1:resources/js/pages/Public/Home.tsx bila perlu).
- Buttons/badges/tabs: teks di prop `label`. Boolean props: isOpen/isDisabled/
  isLoading. Inputs: value + onChange (onChange menerima value langsung, bukan event).
- Tabel data padat: komponen Table/List, BUKAN daftar Card. Di mobile tabel
  harus scroll horizontal (overflow-x-auto pada wrapper Section/Table), BUKAN
  diubah jadi card.
- Bahasa UI: Bahasa Indonesia.
- Form: `useForm` dari @inertiajs/react. Upload file: field File|null +
  `form.post(url, { forceFormData: true })`. Checkbox/switch kirim boolean.
  Hapus: `router.delete(url)` setelah konfirmasi (pakai Dialog bila tersedia,
  atau konfirmasi sederhana dua langkah: tombol Hapus → tombol "Yakin hapus?").
  Move naik/turun: `router.post(url, { direction: 'up' | 'down' })`.
- Flash success/error sudah dirender layout (AppLayout/PublicLayout) — jangan
  render ulang. Error validasi: `form.errors.<field>`.
- Setiap halaman App/SuperAdmin memakai `<AppLayout title="...">`. Halaman
  publik memakai `<PublicLayout>`.
- Entitlement gating di UI: bila `entitlement.can_edit === false`, sembunyikan/
  disable tombol tambah/edit/hapus dan tampilkan catatan "Langganan tidak aktif".
  Kuota: tampilkan "terpakai X dari Y" dari entitlement.quotas (cari key).
  Fitur terkunci (warna/font/banner/hero/template tier/domain): tampilkan
  badge "Butuh Business/Add-on" dan disable input terkait; cek
  entitlement.features.includes('custom_color'|'custom_font'|'custom_banner'|
  'premium_hero'|'custom_domain'|'per_page_seo'|'remove_branding').
- Verifikasi sebelum selesai: `npm run types:check` harus bersih untuk file
  yang kamu sentuh; `npx astryx doctor --built public/build` setelah build.
  Jalankan `npm run build` sekali di akhir tugasmu dan laporkan hasilnya.
  JANGAN commit (koordinator yang commit).

## Shared props (semua halaman)
auth.user: { id, name, email, role, home_path, website_label, website_href,
tenant_slug, company_name, subscription_state, subscription_label,
notifications_unread }, menus, name, status.

## Halaman Publik
### Public/Home — props: packages: BndPackage[], addons: BndAddon[],
templates: BndTemplate[], wa_center_link: string|null
Landing marketing BND, Meta Clean biru-putih, modern & rapi:
- Hero: judul besar "Website Company Profile Profesional untuk Bisnis Anda",
  subjudul, CTA "Mulai Uji Coba Gratis" → /register, CTA sekunder "Lihat Harga"
  → /harga. Tampilkan chip "Uji coba gratis 7 hari" + "Mulai Rp59.000/bulan".
- Section id="fitur": grid fitur (template siap pakai, editor tanpa coding,
  SEO Basic, tombol WhatsApp, Google Maps, formulir kontak, custom domain,
  pratinjau responsif).
- Section id="template": 3 template dari props (nama, deskripsi, tier_label,
  swatch warna default_primary/secondary sebagai pratinjau mini: buat mock
  browser mini dengan token warna template via style backgroundColor dari
  nilai warna props — ini data dinamis, boleh inline style khusus untuk
  swatch/mock ini saja).
- Section harga ringkas: kartu 3 paket dengan toggle Bulanan/Tahunan
  (tahunan = price_12m_label), fitur dari package.features (maks 6 + "+N
  fitur lainnya"), CTA per paket → /register. Paket tengah (business)
  ditonjolkan "Paling Populer".
- Add-on ringkas: daftar addons (nama + harga mulai: monthly/yearly/one_time
  label) dalam tabel/grid ringkas.
- Cara kerja 3 langkah: Daftar → Isi profil & pilih template → Publikasikan.
- Section id="faq": 5-6 pertanyaan (apa itu BND, perlu coding?, cara bayar
  manual, custom domain, masa trial habis, testimoni).
- CTA penutup + tombol WhatsApp bila wa_center_link ada.
### Public/Pricing — props sama. Halaman harga lengkap: toggle periode
1/3/6/12 bulan (harga label per periode), tabel perbandingan kuota
(pages/services/portfolios/galleries/testimonials/articles/sections) +
fitur flags (feature_flags: custom_color, custom_font, custom_domain,
per_page_seo, open_graph, sitemap, page_slug, redirects, remove_branding,
priority_support, custom_banner, premium_hero, template_tier), katalog
add-on lengkap per kategori (category_label), catatan pembayaran manual +
verifikasi, CTA.

## Halaman Tenant (/app/*) — semua props menyertakan tenant: BndTenant
### App/Dashboard — website, template, entitlement, subscription: BndSubscription|null,
messages (preview {id,name,is_read,created_at}), unread_messages,
notifications (preview), invoices (preview), wa_center_link
Kartu status: status website (Terpublikasi/Draft + link /s/{slug} + tombol
Pratinjau), paket & masa berlaku (ends_at/trial_ends_at), domain
(tenant.custom_domain atau site_path), kuota ringkas (progress per kuota),
pesan belum dibaca, invoice terakhir, langkah awal (checklist: lengkapi
profil → pilih template → tambah layanan → publikasikan) dengan link.
Tombol Publish/Unpublish → POST /app/tampilan/publish.
### App/Profile — tenant, website, entitlement. Form POST /app/profil
(multipart): company_name, tagline, description (textarea), founded_year
(number), business_category, address, city, province, postal_code, country,
phone, email, whatsapp, operating_hours, maps_url, logo (file), photo (file).
Tampilkan logo/foto saat ini.
### App/Appearance — tenant, website, templates, entitlement, fonts: string[]
Form POST /app/tampilan (multipart): template_id (pilih dari templates;
yang accessible=false disable + badge tier), primary_color/secondary_color
(color input + text; gated custom_color), font_family (select fonts; gated
custom_font), hero_title, hero_subtitle, hero_image (file; gated
premium_hero), hero_cta_label, hero_cta_url (gated premium_hero),
banner_text (gated custom_banner). Tombol Publish/Unpublish terpisah.
Link ke /app/pratinjau.
### App/Pages — tenant, pages: BndPage[], sections: BndSection[],
page_types: {value,label}[], section_types: {value,label}[], entitlement
Daftar halaman (tabel): judul, tipe, path, status aktif/indexable, jumlah
section, aksi: edit (form inline/dialog: title, slug [home tidak bisa],
is_active, is_indexable, meta_title/meta_description [gated per_page_seo],
og_title, og_description, body), hapus (home tidak bisa), naik/turun.
Tambah halaman: type (select page_types), title, slug opsional.
Per halaman: daftar section miliknya (sections filter page_id): tambah
section (type select, title, subtitle, body, image file, is_active),
edit, hapus, naik/turun.
POST: /app/konten/halaman (store), /app/konten/halaman/{id} (update),
DELETE /app/konten/halaman/{id}, POST /app/konten/halaman/{id}/move,
POST /app/konten/halaman/{id}/section (store section),
POST /app/konten/section/{id}, DELETE /app/konten/section/{id},
POST /app/konten/section/{id}/move.
### App/Services — tenant, services: BndService[], entitlement
CRUD: name, description, image (file), is_active. POST /app/konten/layanan,
POST /app/konten/layanan/{id}, DELETE ..., POST .../{id}/move.
### App/Portfolios — portfolios: BndPortfolio[] — title, description,
category, image, is_active. /app/konten/portofolio...
### App/Galleries — galleries: BndGallery[] — image (wajib saat tambah),
title, alt_text. Grid foto + form. /app/konten/galeri...
### App/Testimonials — testimonials: BndTestimonial[] — name, content,
rating (1-5 select), photo (file), is_published. Catatan: testimoni manual
dari pelanggan asli. /app/konten/testimoni...
### App/Articles — articles: BndArticle[] — title, slug opsional, excerpt,
body (textarea besar), image, meta_title, meta_description, is_published.
POST /app/konten/artikel, POST /app/konten/artikel/{id}, DELETE.
### App/Seo — tenant, website, pages, entitlement, sitemap_url, robots_url
Form POST /app/seo (multipart): meta_title, meta_description, og_image.
Tampilkan canonical (custom_domain verified ? https://domain : site_path),
link sitemap/robots, tabel halaman dengan status indexable + meta per
halaman (read-only, edit di Halaman), catatan fitur SEO Basic + badge
per_page_seo/open_graph/sitemap dari entitlement.features.
### App/Domain — tenant, entitlement, platform_host
Alamat saat ini: {platform_host}{site_path}; form slug POST /app/domain/slug
{slug}; form custom domain POST /app/domain {custom_domain} (gated
custom_domain; status domain_verified; petunjuk DNS: arahkan A/CNAME ke
platform lalu hubungi tim; canonical note).
### App/Preview — tenant, website, entitlement, preview_url, live_url
Toggle ukuran Desktop/Tablet/Mobile mengubah lebar iframe (1280/768/390,
iframe src=preview_url, height ~720). Tombol Publish/Unpublish, buka live_url.
Iframe adalah elemen HTML biasa (bukan div) — boleh.
### App/Messages — tenant, messages: Paginator<BndContactMessage>
Tabel pesan: nama, kontak (email/phone), pesan, status baca, tanggal; aksi
Tandai dibaca POST /app/pesan/{id}/read, Hapus DELETE /app/pesan/{id}.
PaginationBar existing bisa dipakai.
### App/Billing — tenant, entitlement, packages, addons, tenant_addons,
subscriptions, invoices, wa_center_link
- Ringkasan langganan saat ini + kuota.
- Pilih paket: kartu paket dengan pilihan periode (1/3/6/12) radio; add-on
  checklist dengan pilihan periode (1 bulan/12 bulan; one_time = 0) — hanya
  yang kompatibel dengan paket terpilih/paket saat ini (compatible_package_slugs
  null = semua). Total dihitung di UI dari harga props. Tombol "Buat Invoice"
  POST /app/langganan/checkout {package_id, period_months, addon_ids[],
  addon_periods[]}.
- Add-on aktif: tabel tenant_addons.
- Riwayat langganan: tabel subscriptions.
- Invoice: tabel invoices → link /app/langganan/invoice/{id}; status badge.
### App/Invoice — tenant, invoice: BndInvoice, wa_center_link
Detail invoice: nomor, status, item tabel, total, jatuh tempo, alasan
penolakan bila ada, bukti saat ini (proof_url link/gambar), form unggah
bukti POST /app/langganan/invoice/{id}/proof {proof: file} (tampil bila
status pending_payment/rejected), instruksi pembayaran manual + tombol WA.
### App/ServicesPro — tenant, services: BndProfessionalService[],
orders: BndServiceOrder[], wa_center_link
Kartu layanan + qty + tombol Pesan POST /app/layanan-profesional/order
{service_id, qty}. Tabel order saya.
### App/Notifications — tenant, notifications: Paginator<BndNotification>
Daftar notifikasi, Tandai dibaca POST /app/notifikasi/{id}/read, Tandai
semua POST /app/notifikasi/read-all.

## Halaman Super Admin (/superadmin/*)
### SuperAdmin/Dashboard — stats {tenants_total, tenants_active,
websites_published, trials, subscriptions_active, subscriptions_expired,
invoices_waiting, invoices_pending, revenue_total_label, revenue_month_label,
mrr_label}, popular_packages {name,count}[], popular_addons, recent_invoices
{id,number,company_name,status,status_label,total_label,created_at}[],
recent_tenants {id,company_name,slug,status,created_at}[]
Kartu statistik (StatCard existing), tabel invoice & tenant terbaru, paket/
add-on populer. Link cepat ke invoices waiting.
### SuperAdmin/Tenants — tenants: Paginator<row>, filters {search,status}
row: {id, company_name, slug, site_path, owner_name, owner_email, status,
status_label, package_name, subscription_state, subscription_label, ends_at,
is_published, created_at}. Filter search+status (GET dengan query), tabel →
link detail /superadmin/tenants/{id}.
### SuperAdmin/TenantDetail — tenant, owner {id,name,email,phone}|null,
website, entitlement, subscriptions, invoices, tenant_addons
Profil tenant, status langganan+kuota, aksi status POST
/superadmin/tenants/{id}/status {status: active|suspended|terminated},
verifikasi domain POST /superadmin/tenants/{id}/verify-domain (bila
custom_domain ada), tabel langganan & invoice (link detail invoice),
add-on aktif, link website /s/{slug}.
### SuperAdmin/Packages — packages: BndPackage[]
Tabel + form tambah/edit (POST /superadmin/packages, POST
/superadmin/packages/{id}): name, tagline, price_1m/3m/6m/12m (number),
max_pages/services/portfolios/galleries/testimonials/articles/sections,
checkbox fitur (custom_color, custom_font, custom_domain, per_page_seo,
open_graph, sitemap, page_slug, redirects, remove_branding,
priority_support, custom_banner, premium_hero), template_tier select
(standard/business/premium), is_active, sort_order. Nonaktifkan: DELETE.
### SuperAdmin/Addons — addons: BndAddon[], packages: BndPackage[]
Form: name, description, category select (content/design/domain/seo), kind
(quota/feature/one_time), quota_key (pages/services/portfolios/galleries/
testimonials/articles/sections), quota_amount, feature_key (text),
compatible_package_slugs (checkbox dari packages), price_monthly,
price_yearly, price_one_time (number|null), is_active, is_sellable,
sort_order. POST /superadmin/addons, POST /{id}, DELETE /{id}.
### SuperAdmin/Invoices — invoices: Paginator<BndInvoice>, filters
Filter status select + search nomor. Tabel → detail.
### SuperAdmin/InvoiceDetail — invoice, tenant
Item, total, bukti (gambar/link), aksi: Verifikasi POST
/superadmin/invoices/{id}/verify (bila waiting_verification), Tolak POST
/superadmin/invoices/{id}/reject {reason}, Refund POST
/superadmin/invoices/{id}/refund (bila verified). Link tenant.
### SuperAdmin/Templates — templates: BndTemplate[]
Form: name, description, tier select, default_primary_color,
default_secondary_color (color), is_active, sort_order. POST
/superadmin/templates, POST /{id}, DELETE /{id}.
### SuperAdmin/Services — services: BndProfessionalService[], orders:
Paginator<{id,company_name,service_name,status,status_label,notes,created_at}>
Form layanan: name, description, price, price_label, is_active, sort_order.
Order: ubah status POST /superadmin/services/orders/{id} {status, notes}
(status: pending/active/in_progress/completed/cancelled).
### SuperAdmin/Settings — settings {platform_name, trial_days, grace_days,
invoice_due_days, retention_days, wa_center_number}
Form POST /superadmin/settings.
### SuperAdmin/Reports — months {month,revenue_label,invoices_verified}[],
packages {name,active_subscriptions,revenue_label}[], invoice_statuses
{status,label,count}[], subscription_statuses, tenants_total,
revenue_total_label, mrr_label
Tabel laporan ringkas + bar sederhana (lebar proporsional via style width %
dari data — boleh untuk bar chart sederhana).

## Catatan pola
- Paginator props berbentuk {data, links, current_page, ...} (tipe Paginator<T>).
- PaginationBar component existing: cek props-nya di components/PaginationBar.tsx.
- StatCard existing: cek props.
- Untuk select gunakan komponen Astryx yang sesuai (Select/Dropdown — cek via
  `npx astryx component Select`). Untuk textarea: TextArea. Switch: Switch.
  Color: TextInput type color bila ada, atau TextInput teks + swatch.
- Tanggal sudah string "YYYY-MM-DD" atau "YYYY-MM-DD HH:MM" dari backend.
