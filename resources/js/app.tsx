import '../css/layers.css';
import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';

import { withApp } from './lib/with-app';

void createInertiaApp({
    serverHead: true,
    // Progress bar navigasi: biru brand (#1877F2, seed palet tema),
    // muncul cepat agar perpindahan halaman terasa responsif.
    progress: { delay: 120, color: '#1877F2', includeCSS: true, showSpinner: false },
    withApp,
});

// Anchor dalam halaman: dulu luncuran scroll-behavior smooth
// global dibatalkan browser di tengah jalan bila layout berubah
// selama meluncur (terbukti di produksi: lompatan dingin ke #faq
// berhenti jauh dari target pada 5/5 percobaan). Smooth global
// kini dihapus (patch fail-visible 18 Des 2026: residu animasi
// smooth tidak dibatalkan scroll instan programatik dan memarkir
// H1 di bawah header sticky), jadi anchor mendarat instan; tetapi
// pelepasan content-visibility saat idle (PublicLayout) +
// ScrollTrigger.refresh() masih bisa menggeser target sesudah
// mendarat, jadi pengawas ini tetap menjaga pendaratan.
// Pengawas anchor: sesudah hash berubah, periksa berkala — bila
// scroll sudah diam tetapi belum mendarat di scroll-margin target,
// lompat instan; berhenti sesudah ~4 dtk atau begitu pengguna
// menggulir sendiri. Jendela harus melewati pelepasan
// content-visibility idle PublicLayout (timeout 3 dtk): di bawah
// beban, pelepasan itu menggeser target anchor ~37px SESUDAH
// pendaratan awal yang sudah tepat (gate patch fail-visible
// 18 Des 2026, SF-7 mobile-light mendarat 50,8px vs margin 88px),
// jadi pengawas tetap memeriksa selama jendela walau sudah
// mendarat, dan hanya mengoreksi bila bergeser lagi.
if (typeof window !== 'undefined') {
    let anchorWatch = 0;
    const stopAnchorWatch = () => window.clearTimeout(anchorWatch);
    const watchAnchor = () => {
        const id = decodeURIComponent(window.location.hash.slice(1));
        if (!id) return;
        const el = document.getElementById(id);
        if (!el) return;
        stopAnchorWatch();
        let lastY = window.scrollY;
        let checks = 0;
        const tick = () => {
            checks += 1;
            // Target mendarat = scroll-padding html + scroll-margin
            // elemen (keduanya aditif di scrollIntoView/anchor).
            const margin =
                (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) +
                (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
            const landed = Math.abs(el.getBoundingClientRect().top - margin) <= 4;
            const moving = Math.abs(window.scrollY - lastY) > 2;
            lastY = window.scrollY;
            if (!landed && !moving) el.scrollIntoView({ behavior: 'instant' });
            if (checks < 16) anchorWatch = window.setTimeout(tick, 250);
        };
        anchorWatch = window.setTimeout(tick, 250);
    };
    window.addEventListener('hashchange', watchAnchor);
    requestAnimationFrame(watchAnchor);
    for (const event of ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const) {
        window.addEventListener(event, stopAnchorWatch, { passive: true });
    }

    // Pengawas fokus keyboard: penyakit yang sama dengan anchor di
    // atas, tetapi untuk scroll-ke-fokus bawaan browser. Dulu Tab
    // ke kontrol jauh di bawah lipatan memulai luncuran
    // scroll-behavior smooth yang dibatalkan perubahan geometri
    // (pelepasan content-visibility + ScrollTrigger.refresh());
    // smooth global kini dihapus, tetapi pergeseran geometri
    // susulan yang sama masih bisa meninggalkan elemen terfokus
    // di luar viewport —
    // ring fokus tidak terlihat (terbukti jury9: FAQ masih di luar
    // layar sesudah 900ms; reproduksi lokal jury10: 14/29 stop Tab
    // di luar viewport). Koreksi: sesudah fokus mendarat, bila
    // elemen benar-benar di luar zona terlihat (di bawah header
    // sticky, di dalam viewport), lompat instan ke elemen itu —
    // pengguna keyboard memang mengharapkan fokus langsung
    // terlihat, bukan meluncur. Elemen yang sudah terlihat
    // (klik mouse, fokus programatik yang tampak) tidak disentuh;
    // pemeriksaan ulang berkala menangkap pergeseran layout
    // susulan (pin spacer ScrollTrigger) dan berhenti begitu
    // pengguna menggulir/menekan tombol sendiri. Lompatan selalu
    // instan, jadi prefers-reduced-motion otomatis dihormati.
    let focusWatch = 0;
    const stopFocusWatch = () => window.clearTimeout(focusWatch);
    const focusNeedsScroll = (el: HTMLElement): boolean => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        const zoneTop = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        const vh = window.innerHeight;
        const vw = window.innerWidth;
        // Chrome sticky/fixed (header publik, topbar admin, float
        // WA, tombol tutup dialog) memang tinggal di atas zona
        // terlihat: kontrolnya utuh di viewport tetapi rect.bottom
        // <= zoneTop, sehingga tanpa pengecualian ini klik mouse
        // di header saat halaman tergulir akan menyentak scroll
        // ratusan px (review jury10, reproduksi 2000 -> 1503).
        // Konten biasa yang tertutup header (tanpa leluhur
        // sticky/fixed) tetap dikoreksi; tautan drawer off-canvas
        // tidak utuh di viewport sehingga tetap dicoba koreksi.
        if (rect.top >= 0 && rect.bottom <= vh && rect.left >= 0 && rect.right <= vw) {
            for (let node: HTMLElement | null = el; node; node = node.parentElement) {
                const position = getComputedStyle(node).position;
                if (position === 'fixed' || position === 'sticky') return false;
            }
        }
        const intersects = rect.bottom > zoneTop && rect.top < vh && rect.right > 0 && rect.left < vw;
        if (!intersects) return true;
        // Terlihat sebagian: perbaiki hanya bila elemen muat utuh
        // di zona terlihat (elemen lebih tinggi dari viewport,
        // mis. <main> target skip-link, dibiarkan apa adanya).
        const fullyVisible = rect.top >= zoneTop - 1 && rect.bottom <= vh + 1;
        return !fullyVisible && rect.height <= vh - zoneTop;
    };
    const correctFocusScroll = (el: HTMLElement) => {
        if (document.activeElement === el && focusNeedsScroll(el)) {
            el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
        }
    };
    document.addEventListener('focusin', (event) => {
        const el = event.target;
        stopFocusWatch();
        if (!(el instanceof HTMLElement) || el === document.body) return;
        requestAnimationFrame(() => correctFocusScroll(el));
        let checks = 0;
        const tick = () => {
            checks += 1;
            if (document.activeElement !== el) return;
            correctFocusScroll(el);
            if (checks < 6) focusWatch = window.setTimeout(tick, 250);
        };
        focusWatch = window.setTimeout(tick, 250);
    });
    for (const event of ['wheel', 'touchmove', 'pointerdown'] as const) {
        window.addEventListener(event, stopFocusWatch, { passive: true });
    }
    // Reveal panggung jury11 di ponsel (Enter di input nama / chip
    // jenis saat panggung di bawah lipatan): halaman sengaja
    // menggulir menjauhi elemen terfokus agar hasil personalisasi
    // terlihat. Itu bukan scroll yang gagal — berhenti mengoreksi
    // untuk fokus ini; Tab berikutnya memasang pengawas baru.
    window.addEventListener('bnd:reveal-stage', stopFocusWatch);
    window.addEventListener(
        'keydown',
        (event) => {
            // Tab berikutnya memasang pengawas baru lewat focusin;
            // tombol lain (panah/PageDown untuk menggulir, aktivasi)
            // berarti pengguna mengambil alih — jangan dilawan.
            if (event.key !== 'Tab') stopFocusWatch();
        },
        { passive: true },
    );
}

if (import.meta.env.DEV && typeof document !== 'undefined') {
    document.addEventListener('laravel:restarted', (event) => {
        event.preventDefault();
        router.reload();
    });
}
