# BND Visual Regression Gate (Playwright)

Executable form of the UI VERIFICATION CHECKLIST + ECC VERIFICATION GATE in
`~/workspace/novadex/AGENTS.md`. Mechanical specs run **before** any visual
judgment: computed styles, measured spacing, theme ground colors, word-break
scans, and overflow scans — the numbers that screenshots alone missed on
8 Dec 2026.

## Run it

```bash
npm run gate:ui
```

One command. On the Muse VM it starts the SSH relay tunnel to the VPS,
loads test credentials from the VPS credential file (never printed), runs
the suite against production, and prints a PASS/FAIL summary per spec.
Screenshots land in `~/workspace/your_files/bnd-playwright-gate/`.

Elsewhere (or against another surface):

```bash
BND_BASE_URL=http://127.0.0.1:8000 \
BND_SA_PASSWORD=... BND_TENANT_PASSWORD=... \
npm run gate:ui
```

`BND_SA_EMAIL` / `BND_TENANT_EMAIL` default to the production smoke
accounts. `BND_CHROMIUM_EXE` overrides browser detection; without it the
config reuses a cached Chromium under `~/.cache/ms-playwright` when present.

## Why the relay

Chromium on the Muse VM cannot reach `*.sslip.io` or font CDNs directly
(the egress proxy breaks its CONNECT). The runner opens an SSH SOCKS relay
(`ssh -D 18080 hermes-vps`) and launches Chromium with
`--proxy-server=socks5://127.0.0.1:18080`; DNS resolves on the VPS, so TLS
is genuine for every host and the console stays clean exactly as it would
for a real visitor. The relay only activates for `*.sslip.io` base URLs.

## Specs

| Spec | Guards | Pages |
|---|---|---|
| REG-UI-1 | h1 computed size/weight equals the page's Astryx token (never preflight 16px/400) | all 8 |
| REG-UI-2 | card effective inset ≥24px, table cell inset ≥20px, header inset ≥20px, card-row gap median 28px | all 8 |
| REG-UI-3 | scheme applied (data-theme + ground color), h1 contrast ≥4.5 (tenant site ≥3), screenshot artifact | all 8 |
| REG-UI-4 | no mid-word breaks in h1/h2, table headers, Rp values | all 8 |
| REG-UI-5 | no horizontal page overflow (tables scroll internally), hero stats balanced | all 8 |
| REG-EFFECTS-1 | divider drag/keyboard, accordion panel switch, exploded-view separation on scroll | landing |
| REG-A11Y-1 | axe zero violations (moderate/minor need a JUSTIFIED entry with evidence), skip link first, fresh-load Tab reachability + visible focus on every stop, slider/menu/form keyboard wiring, hover response on primary targets | landing, harga, login, tenant × 3 templates (SA preview override) |
| REG-PATCH-FAILVISIBLE | jury13 defects: scroll-reveal fail-visible (tanpa scroll nol reveal jauh-bawah-lipatan tersembunyi, FAQ+CTA opacity 1, capture full-page tanpa scroll region kosong <=200px analisis piksel, JS mati FAQ+CTA terbaca SSR) + header/H1 harga & landing tidak overlap sesudah scroll-through (residu smooth global dihapus, kembali ke atas scrollY=0) | landing, harga |
| REG-JURY13 | finish the skin: imagery pratinjau selesai per jenis usaha (adegan ilustrasi data-scene cocok jenis/nama kopi di panggung, nol sintaks kurung `[ … ]`/`( … )` dan nol blok foto gradien placeholder di mock); hover CTA primer + chip jenis + chip template terangkat >=2px dengan bayangan berubah; morph ganti template kontinu (opasitas efektif lapisan terkuat tidak pernah <0,45, tidak lewat stage kosong); CTA sticky ponsel saat nama terketik + CTA hero di luar viewport (absen saat mengetik, absen saat CTA hero terlihat, tutup lengket, tidak pernah desktop); peek tidak mengiris H1/domain/input saat keyboard terbuka (simulasi resize) | landing |
| REG-JURY12 | nama menaklukkan halaman: H1 hero menjadi nama pengunjung + domain slug.id display type terbaca satu frame 390px tanpa scroll (murni persis, reset pulih, 40 karakter terkomposisi light+dark, nol request membawa nama/slug); mini-peek terpaku di viewport visual saat keyboard terbuka (simulasi resize viewport — bukan keyboard asli), tidak menutupi input, hilang blur/Enter, absen di viewport penuh; preset jenis statistik/kota/rating sendiri + katalog kopi untuk nama kopi; chip template ponsel menggulir panggung masuk frame, slider ponsel parkir 22% berlabel Sebelum/Sesudah; reduced motion takeover seketika; fix review: domain nama wajar/huruf lebar shrink-to-fit tanpa overflow 320/360, panelTop stabil tiap ketukan nama panjang (390/320/360/768/1440), tombol tutup peek bekerja via ketukan+Tab dan lengket sampai sesi fokus berakhir, peek di bawah header terukur 320/768, jendela desktop pendek tidak memicu peek | landing |
| REG-JURY11 | signature moment personal: ketik nama usaha + chip jenis (Kuliner/Bengkel/Salon/Klinik/Toko) membangun ulang panggung hero, slider, akordeon, exploded secara client-only (nol request membawa nama); nama 40 karakter ter-clamp tanpa overflow/geser tinggi di 390px light+dark; jalur keyboard + mengetik menghentikan auto-cycle; reduced motion tukar seketika (+kontrol morph no-preference); pengumuman SR ter-debounce; reset kembali ke demo Bu Siti; ponsel: Enter/chip jenis menggulir panggung masuk viewport (mengetik tidak), nama "$& {city}" literal, CLS ganti jenis tanpa filter + stabilitas tinggi, CTA penutup 40 karakter tanpa overflow | landing |
| REG-JURY10 | jury9 focus-scroll defect: genuine Tab from page top to template chip / accordion header / before-after slider / FAQ summary lands fully in viewport at +150ms and after 900ms settle with visible ring (reducedMotion no-preference — gate default reduce masks it); sequential Tab walk never leaves focus off-screen | landing |
| REG-JURY8 | jury7 leftovers: WA float visible at rest with zero hero-lead/button cover at 390 (lead safe-area), seminar bubble (simulated open seminar via HTML rewrite) yields over lead/CTA, never overlaps WA float, focus preserved; anchor jumps land headings below sticky header (tenant + landing); menu truncation surfaced with derived count; /login meta unique vs home | tenant × 3 templates, landing, login |
| REG-JURY7 | jury6 defect round: tenant header single-row fit 1440/1366/1024 + long-brand/long-nav survival, focus-ring pixel-diff (accordion/chip/slider), harga add-on catalog visible after scroll-through, WA float never covers hero CTA at 390, tenant primary CTA hover lift+shadow+arrow, tenant CLS ≤0.002 under 1500ms-delayed Inter (route-delay + 4× CPU + full scroll) | tenant × 3 templates, landing, harga |

Pages: `/`, `/harga`, `/login`, `/superadmin/dashboard`,
`/superadmin/tenants`, `/app/dashboard`, `/app/konten/produk`,
`/s/warung-makan-bu-siti` — each at desktop 1440 + mobile 390, light + dark.
Every test also fails on console errors or uncaught exceptions.

Auth is a real login through the form (`auth.setup.ts` → `storageState` per
role in `tests/e2e/.auth/`, gitignored). Identity headers such as
`x-sandbox-user-id` are forbidden in BND tests.

## Calibration notes (measured on production, 2026-12-08)

- h1 tokens: landing/harga 60px desktop / 36px mobile; login 39px; app
  pages 31px; tenant site 48px / 30px. All weight 700. Tolerance ±3px.
- Card padding computes 23px + 1px border = **24px effective inset**;
  REG-UI-2 asserts the effective inset, which is what a user perceives.
- Ground colors: light `rgb(240,242,245)`, dark `rgb(24,25,26)`.
- Overflow allowance 1px = sub-pixel rounding, proven by element scan
  (overflowX=1 with zero elements past the viewport).
- Empty-state table rows (colspan) are excluded from data-cell inset
  checks; their content carries its own 28px padding.

## Rules

- A failing spec is the highest-priority bug: stop, fix the root, re-run.
  Never weaken a threshold without element-level evidence recorded in the
  spec (see the REG-UI-4 header-floor fix, commit `74adc8b`, caught by this
  gate's first probe).
- A bug caught by the user must leave a named spec behind before its fix is
  called done.
- Flaky spec? Quarantine with `test.fixme(true, 'reason + date')`, diagnose
  with `--repeat-each=10`; never delete silently.
- `npm run gate:ui` is mandatory evidence in the VERIFY phase of the ECC
  gate for any UI change (see AGENTS.md).
