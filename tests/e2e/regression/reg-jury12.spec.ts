import { test, expect } from '../helpers';

// REG-JURY12 — "nama pengunjung menaklukkan halaman" (17 Dec 2026).
// Jury11 (7,97): personalisasi hidup di dalam mock, tetapi H1 tetap
// generik ("Bisnis Anda"), di ponsel transformasi terjadi di bawah
// lipatan saat mengetik, dan statistik/kota preset bocor sebagai
// slot-fill (17 tahun/4,8/Salatiga untuk semua usaha).
//
// Kontrak yang dijaga spec ini:
// - mengetik nama mengubah H1 hero menjadi nama pengunjung + domain
//   slug.id sebagai display type, terbaca dalam satu frame ponsel
//   390px tanpa scroll; keadaan murni persis seperti sebelumnya
//   (H1 generik untuk crawler/no-JS, blok domain tersembunyi);
// - nama 40 karakter terkomposisi (tanpa overflow, tinggi panel/
//   panggung stabil) di light+dark; reset memulihkan keadaan murni;
// - mini-peek ponsel: saat viewport visual menyusut (keyboard
//   terbuka — disimulasikan resize viewport di Playwright, bukan
//   keyboard asli) pratinjau ringkas terpaku di viewport visual,
//   tidak menutupi input, hilang saat blur/Enter, dan tidak muncul
//   pada viewport penuh;
// - preset jenis memiliki statistik/kota/rating sendiri (tidak ada
//   lagi 17/4,8/Salatiga untuk semua), nama kopi mendapat katalog
//   kopi, bukan ayam geprek;
// - chip template ponsel menggulir panggung masuk viewport seperti
//   Enter/chip jenis; slider ponsel terparkir terbaca dengan label
//   Sebelum/Sesudah di dalam frame;
// - nama tidak pernah meninggalkan browser (termasuk slug domain).
// Fix review jury12 (cacat terukur reviewer, direproduksi lokal):
// - domain display meluber untuk nama wajar/huruf lebar di 320/360
//   (tingkatan karakter + nowrap + lantai clamp) -> shrink-to-fit
//   terukur, tanpa overflow halaman untuk nama selebar apa pun;
// - panel melompat saat mengetik nama panjang (reserve H1/stack
//   tidak terkunci) -> panelTop stabil tiap ketukan di semua lebar;
// - tombol tutup peek mati (blur menyembunyikan+inert sebelum
//   ketukan/Tab aktif, penutupan tidak lengket) dan peek tertutup
//   header sticky (top tebakan 72px) -> sesi fokus panel, tutup
//   lengket, posisi dari header terukur, heuristik keyboard
//   pointer kasar (jendela desktop pendek tidak memicu peek).

const LONG_NAME = 'Bengkel Motor Berkah Jaya Abadi Sejahter'; // 40 karakter

test.describe('REG-JURY12 nama menaklukkan halaman', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('REG-JURY12: H1 + domain menjadi milik pengunjung, terbaca tanpa scroll', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        const leaked: string[] = [];
        gatePage.on('request', (req) => {
            if (
                req.url().includes('Kopi') ||
                req.url().includes('kopi-senja') ||
                (req.postData() ?? '').includes('Kopi Senja')
            ) {
                leaked.push(req.url());
            }
        });
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(600);
        const h1 = gatePage.locator('h1');
        await expect(h1).toContainText('Bisnis Anda');
        await expect(gatePage.getByTestId('hero-domain')).toBeHidden();
        const before = await gatePage.evaluate(() => ({
            panelH: (document.querySelector('[data-testid="personalize-panel"]') as HTMLElement).offsetHeight,
            stageH: (document.querySelector('[data-testid="hero-stage"]') as HTMLElement).offsetHeight,
            panelTop: (
                document.querySelector('[data-testid="personalize-panel"]') as HTMLElement
            ).getBoundingClientRect().top,
        }));

        const input = gatePage.getByTestId('personalize-input');
        await input.click();
        await input.pressSequentially('Kopi Senja', { delay: 30 });
        // Pengumuman SR ter-debounce, bukan per ketukan.
        expect(await gatePage.getByTestId('personalize-announcement').textContent()).toBe('');
        await expect(gatePage.getByTestId('hero-h1-name')).toHaveText('Kopi Senja');
        await expect(h1).not.toContainText('Bisnis Anda');
        const domain = gatePage.getByTestId('hero-domain');
        await expect(domain).toBeVisible();
        await expect(domain).toContainText('kopi-senja.id');
        // Satu frame, tanpa scroll: H1 nama + domain di viewport.
        const frame = await gatePage.evaluate(() => {
            const name = document.querySelector('[data-testid="hero-h1-name"]')!.getBoundingClientRect();
            const dom = document.querySelector('[data-testid="hero-domain"]')!.getBoundingClientRect();
            return {
                scrollY: window.scrollY,
                vh: window.innerHeight,
                nameTop: name.top,
                nameBottom: name.bottom,
                domTop: dom.top,
                domBottom: dom.bottom,
                panelTop: (
                    document.querySelector('[data-testid="personalize-panel"]') as HTMLElement
                ).getBoundingClientRect().top,
                panelH: (document.querySelector('[data-testid="personalize-panel"]') as HTMLElement).offsetHeight,
                stageH: (document.querySelector('[data-testid="hero-stage"]') as HTMLElement).offsetHeight,
            };
        });
        expect(frame.scrollY, 'mengetik tidak menggulir').toBeLessThanOrEqual(1);
        expect(frame.nameTop, 'nama H1 di dalam frame').toBeGreaterThanOrEqual(0);
        expect(frame.domBottom, 'domain di dalam frame tanpa scroll').toBeLessThanOrEqual(frame.vh);
        expect(Math.abs(frame.panelTop - before.panelTop), 'panel tidak bergeser saat takeover').toBeLessThanOrEqual(2);
        expect(Math.abs(frame.panelH - before.panelH), 'tinggi panel stabil').toBeLessThanOrEqual(2);
        expect(Math.abs(frame.stageH - before.stageH), 'tinggi panggung stabil').toBeLessThanOrEqual(2);
        await expect(gatePage.getByTestId('personalize-announcement')).toHaveText(/Kopi Senja/, { timeout: 3000 });
        expect(leaked, 'nama + slug tidak boleh meninggalkan browser').toEqual([]);
    });

    test('REG-JURY12: nama 40 karakter terkomposisi di H1 + domain tanpa overflow', async ({ gatePage }) => {
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.getByTestId('personalize-input').fill(LONG_NAME);
        await expect(gatePage.getByTestId('hero-h1-name')).toContainText('Bengkel Motor Berkah');
        const domain = gatePage.getByTestId('hero-domain');
        await expect(domain).toBeVisible();
        const m = await gatePage.evaluate(() => {
            const dom = document.querySelector('[data-testid="hero-domain"]') as HTMLElement;
            const name = document.querySelector('[data-testid="hero-h1-name"]') as HTMLElement;
            const dr = dom.getBoundingClientRect();
            const nr = name.getBoundingClientRect();
            return {
                overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                domLeft: dr.left,
                domRight: dr.right,
                nameRight: nr.right,
                iw: window.innerWidth,
                domScrollW: dom.scrollWidth,
                domClientW: dom.clientWidth,
            };
        });
        expect(m.overflowX, 'tidak ada overflow horizontal').toBeLessThanOrEqual(1);
        expect(m.domLeft).toBeGreaterThanOrEqual(0);
        expect(m.domRight, 'domain utuh di dalam viewport').toBeLessThanOrEqual(m.iw + 1);
        expect(m.nameRight, 'nama H1 utuh di dalam viewport').toBeLessThanOrEqual(m.iw + 1);
        expect(m.domScrollW, 'domain tidak terpotong elipsis').toBeLessThanOrEqual(m.domClientW + 1);
    });

    test('REG-JURY12: reset memulihkan H1 generik + demo Bu Siti persis', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.getByTestId('personalize-input').fill('Kopi Senja');
        await gatePage.getByTestId('personalize-jenis-bengkel').click();
        await expect(gatePage.getByTestId('hero-h1-name')).toHaveText('Kopi Senja');
        await gatePage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
        await gatePage.getByTestId('personalize-reset').click();
        await expect(gatePage.locator('h1')).toContainText('Bisnis Anda');
        await expect(gatePage.getByTestId('hero-domain')).toBeHidden();
        await expect(gatePage.getByTestId('hero-stage')).toContainText('Warung Makan Bu Siti');
        await expect(gatePage.getByTestId('hero-stage')).toContainText('warung-makan-bu-siti.id');
    });

    test('REG-JURY12: mini-peek terpaku di viewport visual saat keyboard terbuka (simulasi resize)', async ({
        gatePage,
    }, testInfo) => {
        test.skip(!testInfo.project.name.startsWith('mobile'), 'mini-peek hanya di bawah lg');
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(600);
        const input = gatePage.getByTestId('personalize-input');
        const peek = gatePage.getByTestId('personalize-peek');
        // Viewport penuh (keyboard tertutup): mengetik tidak memunculkan peek.
        await input.click();
        await input.pressSequentially('Kopi', { delay: 30 });
        await expect(peek).toBeHidden();
        // Simulasi keyboard terbuka: viewport visual menyusut ke 480px.
        // (Playwright tidak punya keyboard perangkat asli; ini resize
        // visualViewport/layout viewport, dicatat apa adanya.)
        await gatePage.setViewportSize({ width: 390, height: 480 });
        await input.pressSequentially(' Senja', { delay: 30 });
        await expect(peek).toBeVisible();
        await expect(peek).toContainText('Kopi Senja');
        await expect(peek).toContainText('kopi-senja.id');
        const boxes = await gatePage.evaluate(() => {
            const p = document.querySelector('[data-testid="personalize-peek"]')!.getBoundingClientRect();
            const i = document.querySelector('[data-testid="personalize-input"]')!.getBoundingClientRect();
            const overlap = !(p.bottom <= i.top || p.top >= i.bottom || p.right <= i.left || p.left >= i.right);
            return {
                peek: { top: p.top, bottom: p.bottom, left: p.left, right: p.right },
                input: { top: i.top, bottom: i.bottom },
                overlap,
                vh: window.innerHeight,
            };
        });
        expect(boxes.peek.top, 'peek di dalam viewport visual').toBeGreaterThanOrEqual(0);
        expect(boxes.peek.bottom, 'peek di atas keyboard (dalam viewport visual)').toBeLessThanOrEqual(boxes.vh);
        expect(boxes.overlap, 'peek tidak menutupi input').toBe(false);
        // Enter = komitmen: peek hilang, panggung digulir masuk.
        await gatePage.keyboard.press('Enter');
        await expect(peek).toBeHidden();
        // Ketik lagi memunculkan kembali; blur menghilangkan bersih.
        await input.pressSequentially('!', { delay: 30 });
        await expect(peek).toBeVisible();
        await gatePage.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await expect(peek).toBeHidden();
    });

    test('REG-JURY12: preset jenis punya statistik/kota sendiri, katalog kopi untuk nama kopi', async ({
        gatePage,
    }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        test.skip(testInfo.project.name.startsWith('mobile'), 'chip jenis ponsel menggulir panggung; dicakup desktop');
        await gatePage.goto('/', { waitUntil: 'load' });
        const stage = gatePage.getByTestId('hero-stage');
        // Nama kopi + Kuliner: katalog kopi, kota/statistik preset, bukan slot-fill Bu Siti.
        await gatePage.getByTestId('personalize-input').fill('Kopi Senja');
        await expect(stage).toContainText('Es Kopi Susu');
        // Lapisan aktif saja: sizer tak terlihat memang membawa demo
        // Bu Siti (penjaga tinggi), bukan permukaan yang terlihat.
        const activeText = () => stage.evaluate((el) => el.querySelector('[data-active="true"]')?.textContent ?? '');
        expect(await activeText()).not.toContain('Ayam Geprek');
        expect(await activeText()).not.toContain('Salatiga');
        const seen = new Set<string>();
        for (const jenis of ['kuliner', 'bengkel', 'salon', 'klinik', 'toko'] as const) {
            await gatePage.getByTestId(`personalize-jenis-${jenis}`).click();
            await expect(gatePage.getByTestId(`personalize-jenis-${jenis}`)).toHaveAttribute('aria-pressed', 'true');
            const text = await activeText();
            expect(text, `${jenis} tidak membawa kota demo`).not.toContain('Salatiga');
            const stats = await stage.evaluate((el) => {
                const active = el.querySelector('[data-active="true"]');
                return (active?.textContent ?? '').replace(/\s+/g, ' ');
            });
            seen.add(stats.slice(0, 220));
        }
        expect(seen.size, 'setiap jenis permukaan panggungnya berbeda').toBe(5);
        // Bengkel: statistik khas bengkel, bukan 17 tahun Bu Siti.
        await gatePage.getByTestId('personalize-jenis-bengkel').click();
        await expect(stage).toContainText('Semarang');
        expect(await activeText()).not.toContain('17Tahun');
    });

    test('REG-JURY12: ponsel — chip template menggulir panggung masuk, slider berlabel terbaca', async ({
        gatePage,
    }, testInfo) => {
        test.skip(!testInfo.project.name.startsWith('mobile'), 'dock ponsel saja');
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(600);
        await gatePage.getByTestId('personalize-input').fill('Kopi Senja');
        await gatePage.getByTestId('personalize-jenis-bengkel').click();
        const stageTop = () =>
            gatePage.evaluate(() => document.querySelector('[data-testid="hero-stage"]')!.getBoundingClientRect().top);
        await expect.poll(stageTop, { timeout: 5000 }).toBeLessThan(200);
        // Gulir ke chip template di bawah panggung lalu ketuk Creative:
        // panggung harus kembali masuk frame (bukan frame ruang mati).
        await gatePage.evaluate(() => {
            (document.activeElement as HTMLElement | null)?.blur();
            document
                .querySelector('[data-testid="hero-template-chip-2"]')
                ?.scrollIntoView({ block: 'center', behavior: 'instant' });
        });
        await gatePage.waitForTimeout(400);
        await gatePage.getByTestId('hero-template-chip-2').click();
        await expect
            .poll(stageTop, { message: 'chip template menggulir panggung masuk', timeout: 5000 })
            .toBeGreaterThanOrEqual(0);
        expect(await stageTop()).toBeLessThan(200);
        await expect(gatePage.getByTestId('hero-stage')).toContainText('Kopi Senja');
        await gatePage.waitForTimeout(900); // jendela koreksi reveal selesai
        // Slider: label di dalam frame + parkir ponsel terbaca.
        await gatePage.evaluate(() => {
            (document.activeElement as HTMLElement | null)?.blur();
            const el = document.querySelector('[data-testid="before-after"]')!;
            window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 100, behavior: 'instant' });
        });
        await gatePage.waitForTimeout(800);
        const slider = await gatePage.evaluate(() => {
            const root = document.querySelector('[data-testid="before-after"]')!.getBoundingClientRect();
            const before = document.querySelector('[data-testid="slider-label-sebelum"]')!.getBoundingClientRect();
            const after = document.querySelector('[data-testid="slider-label-sesudah"]')!.getBoundingClientRect();
            const handle = document.querySelector('[data-testid="before-after-handle"]')!;
            return {
                root: { top: root.top, bottom: root.bottom, left: root.left, right: root.right },
                before: { top: before.top, bottom: before.bottom, left: before.left, right: before.right },
                after: { top: after.top, bottom: after.bottom, left: after.left, right: after.right },
                pos: Number(handle.getAttribute('aria-valuenow')),
                vh: window.innerHeight,
            };
        });
        expect(slider.before.top, 'label Sebelum di dalam frame').toBeGreaterThanOrEqual(0);
        expect(slider.before.bottom).toBeLessThanOrEqual(slider.vh);
        expect(slider.after.top, 'label Sesudah di dalam frame').toBeGreaterThanOrEqual(0);
        expect(slider.after.bottom).toBeLessThanOrEqual(slider.vh);
        expect(slider.before.left).toBeGreaterThanOrEqual(slider.root.left);
        expect(slider.after.right).toBeLessThanOrEqual(slider.root.right + 1);
        expect(slider.pos, 'parkir ponsel memberi ruang baca sisi Sesudah').toBeLessThanOrEqual(26);
    });

    test('REG-JURY12 fix: domain nama wajar + huruf lebar tidak meluber di 320/360', async ({ gatePage }, testInfo) => {
        test.skip(!testInfo.project.name.startsWith('mobile'), 'overflow domain ponsel sempit');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(600);
        for (const width of [320, 360]) {
            await gatePage.setViewportSize({ width, height: 844 });
            for (const name of [
                'Warung Makan Bu Siti',
                'Wawamama Wawamama',
                'Mawamawa Mawamawa Mawamawa Mawamawa Maw',
                LONG_NAME,
                'M'.repeat(40),
            ]) {
                await gatePage.getByTestId('personalize-input').fill(name);
                await gatePage.waitForTimeout(150);
                const m = await gatePage.evaluate(() => {
                    const dom = document.querySelector('[data-testid="hero-domain"]') as HTMLElement;
                    const range = document.createRange();
                    range.selectNodeContents(dom);
                    const text = range.getBoundingClientRect();
                    const box = dom.getBoundingClientRect();
                    return {
                        textRight: text.right,
                        textW: text.width,
                        boxW: box.width,
                        iw: window.innerWidth,
                        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                    };
                });
                expect(m.textW, `${width}px "${name.slice(0, 18)}" teks domain muat kotaknya`).toBeLessThanOrEqual(
                    m.boxW + 2,
                );
                expect(m.textRight, `${width}px "${name.slice(0, 18)}" domain di dalam viewport`).toBeLessThanOrEqual(
                    m.iw - 8,
                );
                expect(m.pageOverflow, `${width}px "${name.slice(0, 18)}" tanpa overflow halaman`).toBeLessThanOrEqual(1);
            }
        }
    });

    test('REG-JURY12 fix: panel tidak melompat saat mengetik nama panjang', async ({ gatePage }, testInfo) => {
        // 4 lebar x 40 ketukan asli + evaluate per ketukan: di bawah
        // beban VM jury13 gate test ini tembus timeout 90s (1,6m)
        // tanpa deviasi panel. Timeout diperpanjang, threshold
        // deviasi <=2px tidak berubah.
        test.setTimeout(240_000);
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        const widths = testInfo.project.name.startsWith('mobile') ? [390, 320, 360, 768] : [1440];
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(600);
        const panelDocTop = () =>
            gatePage.evaluate(() => {
                const panel = document.querySelector('[data-testid="personalize-panel"]') as HTMLElement;
                return panel.getBoundingClientRect().top + window.scrollY;
            });
        for (const width of widths) {
            await gatePage.setViewportSize({ width, height: width >= 1024 ? 900 : 844 });
            await gatePage.getByTestId('personalize-input').fill('');
            await gatePage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
            await gatePage.waitForTimeout(200);
            const before = await panelDocTop();
            const input = gatePage.getByTestId('personalize-input');
            await input.click();
            let maxDeviation = 0;
            for (const ch of LONG_NAME) {
                await gatePage.keyboard.type(ch);
                maxDeviation = Math.max(maxDeviation, Math.abs((await panelDocTop()) - before));
            }
            expect(maxDeviation, `${width}px panelTop stabil tiap ketukan nama 40 karakter`).toBeLessThanOrEqual(2);
        }
    });

    test('REG-JURY12 fix: tombol tutup peek bekerja via ketukan + Tab dan lengket', async ({ gatePage }, testInfo) => {
        test.skip(!testInfo.project.name.startsWith('mobile'), 'mini-peek hanya di bawah lg');
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(600);
        const input = gatePage.getByTestId('personalize-input');
        const peek = gatePage.getByTestId('personalize-peek');
        await input.click();
        await input.pressSequentially('Kopi Senja', { delay: 20 });
        await gatePage.setViewportSize({ width: 390, height: 480 });
        await input.pressSequentially('!', { delay: 20 });
        await expect(peek).toBeVisible();
        // Ketukan asli pada tombol tutup: peek hilang, fokus tetap di
        // input, ketukan berikutnya tidak memunculkannya lagi.
        const closeBox = await gatePage.getByTestId('personalize-peek-close').boundingBox();
        expect(closeBox, 'tombol tutup peek punya kotak').not.toBeNull();
        await gatePage.touchscreen.tap(closeBox!.x + closeBox!.width / 2, closeBox!.y + closeBox!.height / 2);
        await expect(peek).toBeHidden();
        expect(
            await gatePage.evaluate(() => document.activeElement?.id),
            'fokus tetap di input sesudah ketukan tutup',
        ).toBe('bnd-personalize-input');
        await input.pressSequentially('x', { delay: 20 });
        await expect(peek, 'penutupan lengket: ketukan berikutnya tidak memunculkan peek').toBeHidden();
        // Sesi fokus berakhir (blur keluar) lalu fokus lagi: peek
        // boleh muncul kembali saat mengetik.
        await gatePage.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await input.click();
        await input.pressSequentially('y', { delay: 20 });
        await expect(peek).toBeVisible();
        // Jalur Tab: input -> chip jenis -> tombol tutup peek, peek
        // tetap hidup selama fokus di sesi panel; Enter menutup dan
        // fokus kembali ke input (tidak jatuh ke body).
        await input.focus();
        let reachedClose = false;
        for (let i = 0; i < 10; i++) {
            await gatePage.keyboard.press('Tab');
            const id = await gatePage.evaluate(
                () => (document.activeElement as HTMLElement | null)?.dataset?.testid ?? '',
            );
            if (id === 'personalize-peek-close') {
                reachedClose = true;
                break;
            }
        }
        expect(reachedClose, 'Tab mencapai tombol tutup peek').toBe(true);
        await expect(peek, 'peek tetap terlihat saat tombol tutup terfokus').toBeVisible();
        await gatePage.keyboard.press('Enter');
        await expect(peek).toBeHidden();
        expect(
            await gatePage.evaluate(() => document.activeElement?.id),
            'fokus kembali ke input sesudah tutup via keyboard',
        ).toBe('bnd-personalize-input');
        await input.pressSequentially('z', { delay: 20 });
        await expect(peek, 'penutupan keyboard juga lengket').toBeHidden();
    });

    test('REG-JURY12 fix: peek di bawah header terukur di 320 + 768', async ({ gatePage }, testInfo) => {
        test.skip(!testInfo.project.name.startsWith('mobile'), 'mini-peek hanya di bawah lg');
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(600);
        const input = gatePage.getByTestId('personalize-input');
        const peek = gatePage.getByTestId('personalize-peek');
        await input.click();
        await input.pressSequentially('Kopi Senja', { delay: 20 });
        for (const width of [320, 768]) {
            await gatePage.setViewportSize({ width, height: 480 });
            await input.focus();
            await input.pressSequentially('!', { delay: 20 });
            await expect(peek).toBeVisible();
            const boxes = await gatePage.evaluate(() => {
                const p = document.querySelector('[data-testid="personalize-peek"]')!.getBoundingClientRect();
                const h = document.querySelector('header')!.getBoundingClientRect();
                const i = document.querySelector('[data-testid="personalize-input"]')!.getBoundingClientRect();
                return {
                    peekTop: p.top,
                    peekBottom: p.bottom,
                    headerBottom: h.bottom,
                    overlapInput: !(p.bottom <= i.top || p.top >= i.bottom),
                    vh: window.innerHeight,
                };
            });
            expect(boxes.peekTop, `${width}px peek tidak tertutup header sticky`).toBeGreaterThanOrEqual(
                boxes.headerBottom - 1,
            );
            expect(boxes.peekBottom, `${width}px peek di dalam viewport visual`).toBeLessThanOrEqual(boxes.vh);
            expect(boxes.overlapInput, `${width}px peek tidak menutupi input`).toBe(false);
            await input.pressSequentially('?', { delay: 20 });
        }
    });

    test('REG-JURY12 fix: jendela desktop pendek tidak memicu peek', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name.startsWith('mobile'), 'pointer halus desktop saja');
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.setViewportSize({ width: 1000, height: 500 });
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(600);
        const input = gatePage.getByTestId('personalize-input');
        await input.click();
        await input.pressSequentially('Kopi Senja', { delay: 20 });
        await expect(gatePage.getByTestId('personalize-peek')).toBeHidden();
    });
});

test.describe('REG-JURY12 reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('REG-JURY12: reduced motion takeover seketika tanpa animasi', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.getByTestId('personalize-input').fill('Kopi Senja');
        await expect(gatePage.getByTestId('hero-h1-name')).toHaveText('Kopi Senja');
        await expect(gatePage.getByTestId('hero-domain')).toBeVisible();
        await gatePage.waitForTimeout(500);
        const animations = await gatePage.evaluate(() => {
            const els = [
                document.querySelector('[data-testid="hero-h1-name"]'),
                document.querySelector('[data-testid="hero-domain"]'),
                document.querySelector('[data-testid="personalize-peek"]'),
            ];
            return els.reduce((sum, el) => sum + (el ? el.getAnimations().length : 0), 0);
        });
        expect(animations, 'tidak ada animasi takeover pada reduced motion').toBe(0);
    });
});
