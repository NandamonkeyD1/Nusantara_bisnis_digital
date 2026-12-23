import { test, expect } from '../helpers';

// REG-JURY13 — "finish the skin" (18 Dec 2026).
// Kritik jury12 (7,46): konsep terbaca, kulitnya yang didock —
// imagery preview placeholder (gradien + sintaks kurung
// `[ Kopi Senja — Semarang ]`), hover nyaris tak terlihat, morph
// lewat stage kosong, CTA mobile di bawah lipatan saat typed,
// peek berpotensi mengiris H1.
//
// Kontrak yang dijaga spec ini:
// - imagery pratinjau selesai: adegan ilustrasi per jenis usaha
//   (data-scene cocok dengan jenis terpilih; nama kopi = adegan
//   kopi) di panggung/slider/peek, nol sintaks kurung `[ … ]` /
//   `( … )` wireframe di mock, nol blok foto gradien placeholder;
// - hover hidup: CTA primer + chip jenis + chip template terangkat
//   >=2px dengan bayangan berubah (terbaca di frame diam);
// - morph signature kontinu: selama ganti template tidak ada
//   frame dengan panggung kosong (opasitas efektif lapisan
//   terkuat tidak pernah jatuh di bawah lantai kontinuitas);
// - CTA sticky ponsel saat personal: muncul saat nama terketik +
//   CTA hero di luar viewport, terjangkau tanpa scroll, tidak
//   muncul saat mengetik/keyboard terbuka, dapat ditutup lengket,
//   tidak pernah di desktop;
// - peek tidak mengiris H1/domain saat keyboard terbuka
//   (simulasi resize viewport — bukan keyboard device asli);
// - reserve panggung tidak mengorbankan lipatan (cycle4, kritik
//   reviewer): pita adegan Minimalist selebar kolom meninggikan
//   reserve desktop ke 810px dan mendorong chip template ke
//   y939 (di bawah viewport 900px, chip melayang lepas dari
//   mock). Hero Minimalist kini dua kolom (pernyataan + pelat
//   adegan): reserve desktop <=640px (jury12 590), chip murni
//   utuh di dalam 900px, reserve ponsel <=781px (jury12 741+40).

test.describe('REG-JURY13 finish the skin', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('REG-JURY13: imagery selesai per jenis, nol kurung/gradien placeholder', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(600);

        const audit = () =>
            gatePage.evaluate(() => {
                const mocks = [...document.querySelectorAll('[data-mock-variant]')];
                const stage = document.querySelector('[data-testid="hero-stage"]');
                const activeLayer = stage?.querySelector('[data-active="true"]');
                const photoBlocks = [...document.querySelectorAll('[data-mock-part="photo-block"]')];
                return {
                    bracket: mocks.some((m) => /\[\s/.test(m.textContent ?? '') || /\s\]/.test(m.textContent ?? '')),
                    parenBrand: mocks.some((m) => /\(\s?[A-Z]/.test(m.textContent ?? '')),
                    stageScenes: [...(activeLayer?.querySelectorAll('[data-scene]') ?? [])].map(
                        (s) => (s as HTMLElement).dataset.scene,
                    ),
                    photoWithoutScene: photoBlocks.filter((b) => !b.querySelector('[data-scene]')).length,
                    photoGradient: photoBlocks.filter((b) =>
                        getComputedStyle(b as HTMLElement).backgroundImage.includes('linear-gradient'),
                    ).length,
                };
            });

        // Murni: adegan kuliner Bu Siti, sudah selesai sejak SSR.
        let state = await audit();
        expect(state.bracket, 'nol sintaks kurung [ … ] di mock').toBe(false);
        expect(state.parenBrand, 'nol sintaks kurung ( … ) merek').toBe(false);
        expect(state.stageScenes, 'panggung murni = adegan kuliner').toContain('kuliner');
        expect(state.photoWithoutScene, 'setiap blok foto berisi adegan').toBe(0);
        expect(state.photoGradient, 'nol blok foto gradien placeholder').toBe(0);

        // Nama kopi = adegan kopi di panggung.
        const input = gatePage.getByTestId('personalize-input');
        await input.click();
        await input.pressSequentially('Kopi Senja', { delay: 25 });
        await gatePage.waitForTimeout(700);
        state = await audit();
        expect(state.stageScenes, 'nama kopi = adegan kopi').toContain('kopi');
        expect(state.bracket, 'personalisasi tetap nol kurung').toBe(false);

        // Ganti jenis = adegan mengikuti jenis.
        await gatePage.getByTestId('personalize-jenis-bengkel').click();
        await gatePage.waitForTimeout(700);
        state = await audit();
        expect(state.stageScenes, 'jenis bengkel = adegan bengkel').toContain('bengkel');
        await gatePage.getByTestId('personalize-jenis-klinik').click();
        await gatePage.waitForTimeout(700);
        state = await audit();
        expect(state.stageScenes, 'jenis klinik = adegan klinik').toContain('klinik');
    });

    test('REG-JURY13: reserve panggung ramping, chip template di dalam lipatan desktop', async ({
        gatePage,
    }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        // Jury13 gate: reserve terukur 736 vs 757 antar run — font
        // swap yang mendarat sesudah tunggu tetap 800ms di bawah
        // beban VM mengubah tinggi mock. Tunggu fonts.ready lalu
        // reserve stabil (dua baca sama 400ms berjarak) sebelum
        // mengukur; threshold tidak berubah.
        await gatePage.evaluate(() => document.fonts.ready.then(() => undefined));
        await gatePage.waitForTimeout(800);

        const measure = () =>
            gatePage.evaluate(() => {
                const stage = document.querySelector('[data-testid="hero-stage"]') as HTMLElement;
                const chips = [...document.querySelectorAll('[data-testid^="hero-template-chip-"]')].map((chip) => {
                    const rect = chip.getBoundingClientRect();
                    return { top: rect.top + window.scrollY, bottom: rect.bottom + window.scrollY };
                });
                const activeMock = stage.querySelector('[data-active="true"] [data-mock-variant]') as HTMLElement;
                const stageRect = stage.getBoundingClientRect();
                const mockRect = activeMock.getBoundingClientRect();
                return {
                    reserve: Math.round(stageRect.height),
                    chips,
                    deadTop: Math.round(mockRect.top - stageRect.top),
                    deadBottom: Math.round(stageRect.bottom - mockRect.bottom),
                    vh: window.innerHeight,
                };
            });

        // Murni (keadaan pertama yang dilihat juri): reserve tidak
        // boleh jauh di atas jury12 dan ruang mati tidak menumpuk.
        // Stabilkan dulu: dua baca reserve sama 400ms berjarak.
        await expect
            .poll(
                async () => {
                    const a = (await measure()).reserve;
                    await gatePage.waitForTimeout(400);
                    const b = (await measure()).reserve;
                    return a === b ? 'stable' : `${a}/${b}`;
                },
                { timeout: 10_000 },
            )
            .toBe('stable')
            .catch(() => undefined);
        const pristine = await measure();
        if (testInfo.project.name.startsWith('desktop')) {
            expect(pristine.reserve, 'reserve desktop <=640px (jury12 590, cycle3 810)').toBeLessThanOrEqual(640);
            for (const chip of pristine.chips) {
                expect(chip.bottom, 'chip template murni utuh di dalam viewport 900px').toBeLessThanOrEqual(900);
            }
        } else {
            expect(pristine.reserve, 'reserve ponsel <=781px (jury12 741 + 40)').toBeLessThanOrEqual(781);
        }
        expect(Math.abs(pristine.deadTop - pristine.deadBottom), 'ruang mati terbagi rata').toBeLessThanOrEqual(4);
        expect(pristine.deadTop, 'ruang mati atas tidak lepas dari mock').toBeLessThanOrEqual(80);

        // Personal: reserve terkunci sizer — tinggi panggung dan
        // posisi chip tidak bergerak saat mengetik.
        await gatePage.getByTestId('personalize-input').fill('Kopi Senja');
        await gatePage.waitForTimeout(800);
        // Poll sampai reserve kembali ke nilai murni (font/morph
        // settle di bawah beban bisa lewat 800ms); asersi kesamaan
        // persis di bawah tetap yang memutuskan.
        await expect
            .poll(async () => (await measure()).reserve, { timeout: 8_000 })
            .toBe(pristine.reserve)
            .catch(() => undefined);
        const typed = await measure();
        expect(typed.reserve, 'reserve stabil saat personalisasi').toBe(pristine.reserve);
        expect(typed.chips[0].top, 'chip tidak melompat saat mengetik').toBeCloseTo(pristine.chips[0].top, 0);
    });

    test('REG-JURY13: hover CTA + chip terangkat dengan bayangan', async ({ gatePage }, testInfo) => {
        test.skip(!testInfo.project.name.startsWith('desktop'), 'hover pointer halus hanya desktop');
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(800);

        const measure = (selector: string) =>
            gatePage.evaluate((sel) => {
                const el = document.querySelector(sel) as HTMLElement;
                const cs = getComputedStyle(el);
                const matrix = new DOMMatrixReadOnly(cs.transform === 'none' ? undefined : cs.transform);
                return { ty: matrix.m42, shadow: cs.boxShadow };
            }, selector);

        const cases: [string, string][] = [
            ['CTA primer', '.bnd-hero-ctas .bnd-cta'],
            ['chip jenis', '[data-testid="personalize-jenis-salon"]'],
            ['chip template', '[data-testid="hero-template-chip-2"]'],
        ];
        for (const [label, selector] of cases) {
            const target = gatePage.locator(selector).first();
            await target.scrollIntoViewIfNeeded();
            await gatePage.waitForTimeout(600);
            const rest = await measure(selector);
            await target.hover();
            // Tunggu transisi hover SELESAI (angkat penuh -2/-3px),
            // bukan tebakan milidetik: berhenti di -1,9 lalu
            // mengasersi <=-2 adalah flake bawaan (chip berhenti
            // tepat di -2, sampel di tengah transisi terbaca -1,93).
            await gatePage.waitForFunction(
                (sel) => {
                    const el = document.querySelector(sel) as HTMLElement;
                    const t = getComputedStyle(el).transform;
                    return t !== 'none' && new DOMMatrixReadOnly(t).m42 <= -2;
                },
                selector,
                { timeout: 3000 },
            );
            const hover = await measure(selector);
            expect(hover.ty, `${label} terangkat >=2px saat hover`).toBeLessThanOrEqual(-2);
            expect(hover.shadow, `${label} bayangan berubah saat hover`).not.toBe(rest.shadow);
            expect(hover.shadow, `${label} bayangan hover bukan none`).not.toBe('none');
            await gatePage.mouse.move(0, 0);
            await gatePage.waitForTimeout(250);
        }
    });

    test('REG-JURY13: morph template kontinu, tidak lewat stage kosong', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(800);
        const chip = gatePage.getByTestId('hero-template-chip-2');
        await chip.scrollIntoViewIfNeeded();
        await gatePage.waitForTimeout(300);

        // Sampel opasitas efektif tiap frame selama morph: lapisan
        // terkuat (opasitas lapisan x grup headline-nya) tidak
        // boleh jatuh di bawah lantai kontinuitas 0,45.
        const sampling = gatePage.evaluate(
            () =>
                new Promise<{ minStrongest: number; frames: number }>((resolve) => {
                    const layers = [...document.querySelectorAll('.bnd-stage-layer')];
                    let minStrongest = 1;
                    let frames = 0;
                    const start = performance.now();
                    // Interval, bukan rAF: rAF headless ter-throttle
                    // (terukur 4 frame/900ms lokal), sedangkan
                    // transisi CSS berjalan menurut waktu dan
                    // computed style memaksa nilai terkini.
                    const timer = window.setInterval(() => {
                        const strongest = Math.max(
                            ...layers.map((layer) => {
                                const layerOpacity = parseFloat(getComputedStyle(layer).opacity);
                                const headline = layer.querySelector('[data-morph-stage="headline"]');
                                const groupOpacity = headline ? parseFloat(getComputedStyle(headline).opacity) : 1;
                                return layerOpacity * groupOpacity;
                            }),
                        );
                        minStrongest = Math.min(minStrongest, strongest);
                        frames += 1;
                        if (performance.now() - start >= 1400) {
                            window.clearInterval(timer);
                            resolve({ minStrongest, frames });
                        }
                    }, 16);
                }),
        );
        await chip.click();
        const result = await sampling;
        expect(result.frames, 'sampel frame morph cukup').toBeGreaterThan(3);
        expect(result.minStrongest, 'tidak ada frame stage kosong selama morph').toBeGreaterThanOrEqual(0.45);
        await expect(gatePage.getByTestId('hero-stage')).toHaveAttribute(
            'data-active-template',
            /creative|minimalist|corporate/,
        );
    });

    test('REG-JURY13: CTA sticky ponsel saat personal, aman dari input', async ({ gatePage }, testInfo) => {
        test.skip(!testInfo.project.name.startsWith('mobile'), 'CTA sticky hanya di bawah lg');
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(700);
        const sticky = gatePage.getByTestId('personalize-sticky-cta');
        // Murni: tidak ada CTA sticky.
        await expect(sticky).toBeHidden();

        const input = gatePage.getByTestId('personalize-input');
        await input.click();
        await input.pressSequentially('Kopi Senja', { delay: 25 });
        await gatePage.waitForTimeout(500);
        // Sedang mengetik (input fokus): sticky tidak menutupi input.
        await expect(sticky, 'sticky absen saat mengetik').toBeHidden();

        // Blur + CTA hero digulir masuk viewport: sticky tidak
        // menduplikasi CTA yang sudah terlihat. (Di posisi awal
        // ponsel CTA hero di bawah lipatan, jadi sticky memang
        // boleh muncul sesudah blur — itu momen niat puncaknya.)
        await gatePage.evaluate(() => {
            (document.activeElement as HTMLElement)?.blur();
            document.querySelector('.bnd-hero-ctas')?.scrollIntoView({ block: 'center', behavior: 'instant' });
        });
        await gatePage.waitForTimeout(600);
        await expect(sticky, 'sticky absen saat CTA hero terlihat').toBeHidden();

        // Scroll melewati hero: sticky muncul, terjangkau tanpa
        // scroll lanjutan, label membawa nama.
        await gatePage.evaluate(() => window.scrollTo({ top: 1600, behavior: 'instant' }));
        await expect(sticky).toBeVisible({ timeout: 3000 });
        await expect(gatePage.getByTestId('personalize-sticky-cta-link')).toContainText('Kopi Senja');
        const box = await sticky.boundingBox();
        expect(box, 'sticky punya kotak').not.toBeNull();
        expect(box!.y + box!.height, 'sticky di dalam viewport').toBeLessThanOrEqual(844);
        expect(box!.y, 'sticky di paruh bawah viewport').toBeGreaterThan(422);

        // Tutup = lengket walau scroll lagi.
        await gatePage.getByTestId('personalize-sticky-cta-close').click();
        await expect(sticky).toBeHidden();
        await gatePage.evaluate(() => window.scrollTo({ top: 2400, behavior: 'instant' }));
        await gatePage.waitForTimeout(500);
        await expect(sticky, 'penutupan sticky lengket').toBeHidden();
    });

    test('REG-JURY13: CTA sticky tidak pernah di desktop', async ({ gatePage }, testInfo) => {
        test.skip(!testInfo.project.name.startsWith('desktop'), 'khusus desktop');
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(700);
        await gatePage.getByTestId('personalize-input').fill('Kopi Senja');
        await gatePage.evaluate(() => {
            (document.activeElement as HTMLElement)?.blur();
            window.scrollTo({ top: 1600, behavior: 'instant' });
        });
        await gatePage.waitForTimeout(600);
        await expect(gatePage.getByTestId('personalize-sticky-cta')).toBeHidden();
    });

    test('REG-JURY13: peek tidak mengiris H1/domain saat keyboard terbuka', async ({ gatePage }, testInfo) => {
        test.skip(!testInfo.project.name.startsWith('mobile'), 'mini-peek hanya di bawah lg');
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(700);
        const input = gatePage.getByTestId('personalize-input');
        await input.click();
        await input.pressSequentially('Kopi Senja', { delay: 25 });
        // Simulasi keyboard terbuka: viewport visual menyusut.
        await gatePage.setViewportSize({ width: 390, height: 480 });
        await gatePage.waitForTimeout(600);
        const boxes = await gatePage.evaluate(() => {
            const rect = (sel: string) => {
                const r = document.querySelector(sel)!.getBoundingClientRect();
                return { top: r.top, bottom: r.bottom };
            };
            const peek = document.querySelector('[data-testid="personalize-peek"]') as HTMLElement;
            return {
                peekVisible: peek.dataset.peekVisible,
                peek: rect('[data-testid="personalize-peek"]'),
                h1: rect('[data-testid="hero-h1-name"]'),
                domain: rect('[data-testid="hero-domain"]'),
                input: rect('[data-testid="personalize-input"]'),
            };
        });
        if (boxes.peekVisible === 'true') {
            const overlaps = (a: { top: number; bottom: number }, b: { top: number; bottom: number }) =>
                a.top < b.bottom && a.bottom > b.top;
            expect(overlaps(boxes.peek, boxes.h1), 'peek tidak mengiris H1').toBe(false);
            expect(overlaps(boxes.peek, boxes.domain), 'peek tidak mengiris domain').toBe(false);
            expect(overlaps(boxes.peek, boxes.input), 'peek tidak menutupi input').toBe(false);
        }
        // Bila tidak ada slot bersih peek absen — itu juga lulus:
        // yang dilarang adalah mengiris, bukan absen.
    });
});
