import { test, expect } from '../helpers';

// REG-PATCH-FAILVISIBLE — dua cacat jury13 (18 Dec 2026), patch
// bedah tanpa putaran juri:
//
// 1. Scroll-reveal fail-visible. Frame full-page jury13 menunjukkan
//    region kosong ~1.000px: GSAP from() + ScrollTrigger menerapkan
//    opacity:0 ke SEMUA target bawah lipatan saat idle-load
//    (immediateRender), jadi capture full-page / print /
//    find-in-page / lompat anchor yang tidak menggulir melewati
//    trigger merender seksi kosong (terukur di produksi: 27 elemen
//    reveal opacity<0,05 tanpa scroll sama sekali). Kontrak baru:
//    konten terlihat secara default; pre-state hanya dipasang
//    sesudah IntersectionObserver memastikan elemen masih di bawah
//    lipatan tetapi mendekat (zona approach <= 1,5x viewport).
//    Tanpa JS, FAQ + CTA penutup tetap terbaca dari SSR. Capture
//    full-page tanpa scroll tidak boleh punya region kosong
//    >200px (analisis piksel baris nyaris-blank terpanjang).
//
// 2. Overlap header/H1 harga. Geometri saat load sebenarnya bersih
//    (jeda header->H1 96px ponsel / 96px desktop); overlap lahir
//    dari residu animasi scroll-behavior:smooth global yang tidak
//    dibatalkan scroll instan programatik — scroll-through lalu
//    scrollTo(0,'instant') mendarat di scrollY 143-353 dan H1
//    terparkir di bawah header sticky (overlap terukur 47px
//    ponsel). Smooth global dihapus; glide koreografis memakai
//    behavior:'smooth' eksplisit di call site. Kontrak: sesudah
//    scroll-through + kembali ke atas, scrollY=0 dan header tidak
//    mengiris H1, di /harga dan /.

test.describe('REG-PATCH-FAILVISIBLE reveal + header overlap', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('REG-PATCH-FAILVISIBLE: tanpa scroll, tidak ada reveal jauh di bawah lipatan yang disembunyikan', async ({
        gatePage,
    }) => {
        await gatePage.goto('/', { waitUntil: 'load' });
        // GSAP idle-load + pemasangan observer selesai; TANPA scroll.
        await gatePage.waitForTimeout(4000);
        const audit = await gatePage.evaluate(() => {
            const vh = window.innerHeight;
            const els = [...document.querySelectorAll('[data-reveal], [data-reveal-group] > *, [data-reveal-line]')];
            const hidden = els
                .filter((el) => parseFloat(getComputedStyle(el).opacity) < 0.05)
                .map((el) => ({
                    top: Math.round(el.getBoundingClientRect().top),
                    text: (el.textContent ?? '').trim().slice(0, 40),
                }));
            const faq = document.querySelector('#faq');
            const cta = [...document.querySelectorAll('[data-reveal]')].find((el) =>
                (el.textContent ?? '').includes('Mulai Sekarang'),
            );
            return {
                scrollY: Math.round(window.scrollY),
                vh,
                // Yang boleh tersembunyi hanya zona approach: masih
                // di bawah lipatan dan dalam 1,5x viewport.
                hiddenOutsideApproach: hidden.filter((h) => h.top < vh || h.top >= vh * 1.5),
                faqOpacity: faq ? getComputedStyle(faq.querySelector('[data-reveal]') ?? faq).opacity : null,
                faqText: (faq?.textContent ?? '').includes('Pertanyaan yang sering diajukan'),
                ctaOpacity: cta ? getComputedStyle(cta).opacity : null,
                ctaText: (cta?.textContent ?? '').includes('Website profesional untuk bisnis Anda'),
            };
        });
        expect(audit.scrollY, 'spec ini tidak menggulir').toBe(0);
        expect(
            audit.hiddenOutsideApproach,
            'tidak ada konten jauh di bawah lipatan yang disembunyikan pre-state reveal',
        ).toEqual([]);
        expect(audit.faqText, 'teks FAQ ada').toBe(true);
        expect(audit.faqOpacity, 'FAQ terlihat tanpa scroll').toBe('1');
        expect(audit.ctaText, 'teks CTA penutup ada').toBe(true);
        expect(audit.ctaOpacity, 'CTA penutup terlihat tanpa scroll').toBe('1');
    });

    test('REG-PATCH-FAILVISIBLE: capture full-page tanpa scroll tanpa region kosong >200px', async ({ gatePage }) => {
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(4000);
        // Spacer pin exploded-view (jarak gulir 130vh dengan frame
        // terpaku di viewport saat gulir nyata) memang kosong di
        // capture diam — terukur 1.331px juga di frame jury13
        // sesudah scroll-through, jadi bukan cacat reveal; print
        // meruntuhkannya via CSS @media print. Koordinat band-nya
        // tidak stabil di capture (tinggi spacer bergantung vh,
        // capture mengubah vh), jadi kontrak pikselnya: tepat satu
        // region kosong besar boleh ada (spacer pin itu), region
        // kosong kedua terpanjang wajib <=200px. Frame jury13
        // gagal kontrak ini di kedua lebar (desktop blank 1.331 +
        // 1.540 FAQ/CTA; ponsel 570 + 11.016), frame sesudah patch
        // lulus (satu spacer + sisanya padding seksi <=197px).
        const shot = await gatePage.screenshot({ fullPage: true });
        // Analisis piksel di browser: baris "kosong" = <0,05% piksel
        // menyimpang dari warna tengah baris itu.
        const blankRuns = await gatePage.evaluate(async (b64) => {
            const img = new Image();
            img.src = `data:image/png;base64,${b64}`;
            await img.decode();
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d')!;
            ctx.drawImage(img, 0, 0);
            const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const runs: number[] = [];
            let run = 0;
            for (let y = 0; y < height; y++) {
                const mid = (y * width + Math.floor(width / 2)) * 4;
                const [mr, mg, mb] = [data[mid], data[mid + 1], data[mid + 2]];
                let ink = 0;
                for (let x = 0; x < width; x += 2) {
                    const i = (y * width + x) * 4;
                    if (Math.abs(data[i] - mr) + Math.abs(data[i + 1] - mg) + Math.abs(data[i + 2] - mb) > 36) {
                        ink++;
                    }
                }
                if (ink / (width / 2) < 0.0005) {
                    run++;
                } else {
                    if (run > 0) runs.push(run);
                    run = 0;
                }
            }
            if (run > 0) runs.push(run);
            return runs.sort((a, b) => b - a);
        }, shot.toString('base64'));
        expect(
            blankRuns[1] ?? 0,
            `region kosong kedua terpanjang di capture full-page tanpa scroll (px); semua run: ${blankRuns.slice(0, 5).join(',')}`,
        ).toBeLessThanOrEqual(200);
    });

    test('REG-PATCH-FAILVISIBLE: JS mati, FAQ + CTA tetap terbaca dari SSR', async ({ browser }, testInfo) => {
        const scheme = testInfo.project.name.endsWith('dark') ? 'dark' : 'light';
        const mobile = testInfo.project.name.startsWith('mobile');
        const ctx = await browser.newContext({
            viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
            colorScheme: scheme,
            javaScriptEnabled: false,
            ...(mobile ? { hasTouch: true, isMobile: true } : {}),
        });
        const page = await ctx.newPage();
        await page.goto('/', { waitUntil: 'load' });
        const audit = await page.evaluate(() => {
            const faq = document.querySelector('#faq');
            const body = document.body.textContent ?? '';
            const hidden = [...document.querySelectorAll('[data-reveal], [data-reveal-group] > *')].filter(
                (el) => parseFloat(getComputedStyle(el).opacity) < 0.05,
            ).length;
            return {
                faqVisible: !!faq && getComputedStyle(faq).opacity === '1',
                faqText: body.includes('Pertanyaan yang sering diajukan'),
                ctaText: body.includes('Website profesional untuk bisnis Anda'),
                hidden,
            };
        });
        expect(audit.faqText, 'teks FAQ di SSR tanpa JS').toBe(true);
        expect(audit.ctaText, 'teks CTA di SSR tanpa JS').toBe(true);
        expect(audit.faqVisible, 'FAQ opacity 1 tanpa JS').toBe(true);
        expect(audit.hidden, 'nol reveal tersembunyi tanpa JS').toBe(0);
        await ctx.close();
    });

    for (const path of ['/harga', '/']) {
        test(`REG-PATCH-FAILVISIBLE: header tidak mengiris H1 sesudah scroll-through ${path}`, async ({ gatePage }) => {
            await gatePage.goto(path, { waitUntil: 'load' });
            await gatePage.waitForTimeout(1500);
            const geom = await gatePage.evaluate(async () => {
                const measure = () => {
                    const header = document.querySelector('header')!.getBoundingClientRect();
                    const h1 = document.querySelector('h1')!.getBoundingClientRect();
                    return {
                        scrollY: Math.round(window.scrollY),
                        headerBottom: Math.round(header.bottom),
                        h1Top: Math.round(h1.top),
                        overlap: Math.round(Math.min(header.bottom, h1.bottom) - Math.max(header.top, h1.top)),
                    };
                };
                const atLoad = measure();
                // Scroll-through persis metode shoot jury13.
                const step = Math.max(300, window.innerHeight * 0.8);
                for (let y = 0; y < document.body.scrollHeight; y += step) {
                    window.scrollTo(0, y);
                    await new Promise((r) => setTimeout(r, 70));
                }
                window.scrollTo(0, document.body.scrollHeight);
                await new Promise((r) => setTimeout(r, 600));
                window.scrollTo({ top: 0, behavior: 'instant' });
                await new Promise((r) => setTimeout(r, 600));
                return { atLoad, afterReturn: measure() };
            });
            expect(geom.atLoad.overlap, `overlap header/H1 saat load ${path}`).toBeLessThanOrEqual(0);
            expect(geom.afterReturn.scrollY, `kembali ke atas mendarat tepat ${path}`).toBe(0);
            expect(geom.afterReturn.overlap, `overlap header/H1 sesudah scroll-through ${path}`).toBeLessThanOrEqual(0);
            expect(geom.afterReturn.h1Top, `H1 di bawah header ${path}`).toBeGreaterThanOrEqual(
                geom.afterReturn.headerBottom,
            );
        });
    }
});
