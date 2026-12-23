import { test, expect } from '../helpers';

// REG-JURY11 — signature moment diperdalam: "Ketik nama usaha Anda,
// website-nya jadi di depan mata" (17 Dec 2026, Creativity 7.6
// bottleneck jury10).
//
// Sebelumnya pengunjung hanya penonton: chip template + auto-cycle
// 5,5 detik memutar satu usaha demo tetap (Warung Makan Bu Siti).
// Jury11 menambah input nama usaha + chip jenis usaha
// (Kuliner/Bengkel/Salon/Klinik/Toko) di hero; objek demo bersama
// di Home diturunkan ulang secara client-only sehingga nama, inisial
// logo, slug domain, headline, katalog, dan CTA WhatsApp berubah
// serentak di panggung hero (3 template), slider sebelum/sesudah,
// akordeon, dan exploded view. Keadaan SSR bawaan tetap demo Bu
// Siti persis; morph bertahap diputar ulang ter-debounce saat jeda
// mengetik (bukan per ketukan), pengumuman SR juga ter-debounce.
//
// Kontrak yang dijaga spec ini:
// - mengetik membangun ulang panggung + slider + domain + CTA hero,
//   tanpa request jaringan yang membawa nama (client-only);
// - chip jenis menukar headline/CTA katalog/WhatsApp, nama contoh
//   tampil bila input kosong, nama ketikan dipertahankan;
// - nama 40 karakter ter-clamp: tidak ada overflow horizontal,
//   tinggi panggung/panel tidak berubah (CLS), di 390px light+dark;
// - jalur keyboard penuh (Tab ke input -> chip jenis -> aktivasi),
//   mengetik menghentikan auto-cycle seperti pilihan manual;
// - reduced motion: tukar seketika, tanpa animasi morph;
// - reset mengembalikan demo Bu Siti;
// - fix-forward review jury11: di ponsel panggung di bawah lipatan,
//   Enter/chip jenis menggulir panggung masuk viewport (mengetik
//   tidak menggulir), nama "$& {city}" tampil literal, CLS ganti
//   jenis diukur tanpa filter hadRecentInput + stabilitas tinggi,
//   CTA penutup nama 40 karakter tidak overflow.

const LONG_NAME = 'Bengkel Motor Berkah Jaya Abadi Sejahtera'; // 42 -> terpotong maxLength 40

test.describe('REG-JURY11 personalisasi nama usaha', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('REG-JURY11: mengetik membangun ulang panggung, slider, domain, dan CTA tanpa jaringan', async ({
        gatePage,
    }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        const leaked: string[] = [];
        gatePage.on('request', (req) => {
            if (req.url().includes('Kopi') || (req.postData() ?? '').includes('Kopi Senja')) {
                leaked.push(req.url());
            }
        });
        await gatePage.goto('/', { waitUntil: 'load' });
        const input = gatePage.getByTestId('personalize-input');
        await expect(input).toBeVisible();
        const stage = gatePage.getByTestId('hero-stage');
        await expect(stage).toContainText('Warung Makan Bu Siti');
        await expect(stage).toContainText('warung-makan-bu-siti.id');

        await input.click();
        await input.pressSequentially('Kopi Senja', { delay: 30 });
        // Pengumuman SR ter-debounce: baca seketika (bukan polling
        // expect, yang akan menunggu sampai pengumuman tiba).
        const live = gatePage.getByTestId('personalize-announcement');
        expect(await live.textContent(), 'pengumuman belum muncul per ketukan').toBe('');
        // Teks bertukar seketika per ketukan di semua permukaan.
        await expect(stage).toContainText('Kopi Senja');
        await expect(stage).toContainText('kopi-senja.id');
        await expect(gatePage.getByTestId('before-after')).toContainText('Kopi Senja');
        await expect(gatePage.getByTestId('template-accordion')).toContainText('Kopi Senja');
        await expect(gatePage.getByTestId('exploded-view')).toContainText('Kopi Senja');
        await expect(gatePage.getByRole('link', { name: /Buat website Kopi Senja/ }).first()).toBeVisible();

        await expect(live).toHaveText(/Pratinjau website Kopi Senja ditampilkan/, { timeout: 3000 });
        expect(leaked, 'nama usaha tidak boleh meninggalkan browser').toEqual([]);
    });

    test('REG-JURY11: chip jenis menukar headline/CTA dan mempertahankan nama ketikan', async ({
        gatePage,
    }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        const stage = gatePage.getByTestId('hero-stage');
        const bengkel = gatePage.getByTestId('personalize-jenis-bengkel');
        await expect(gatePage.getByTestId('personalize-jenis-kuliner')).toHaveAttribute('aria-pressed', 'true');

        // Tanpa nama ketikan: nama contoh jenis tampil.
        await bengkel.click();
        await expect(bengkel).toHaveAttribute('aria-pressed', 'true');
        await expect(stage).toContainText('Bengkel Sinar Jaya');
        await expect(stage).toContainText('Servis cepat, motor kembali prima');
        await expect(stage).toContainText('Lihat Layanan');
        await expect(stage).toContainText('Booking via WhatsApp');
        await expect(gatePage.getByTestId('before-after')).toContainText('Bengkel Sinar Jaya');

        // Dengan nama ketikan: nama dipertahankan, konten jenis bertukar.
        const input = gatePage.getByTestId('personalize-input');
        await input.fill('MotorKu');
        await gatePage.getByTestId('personalize-jenis-salon').click();
        await expect(stage).toContainText('MotorKu');
        await expect(stage).toContainText('motorku.id');
        await expect(stage).toContainText('Tampil segar, percaya diri');
        await expect(stage).toContainText('Reservasi via WhatsApp');
    });

    test('REG-JURY11: nama 40 karakter ter-clamp tanpa overflow atau geser tinggi', async ({ gatePage }) => {
        await gatePage.goto('/', { waitUntil: 'load' });
        const stage = gatePage.getByTestId('hero-stage');
        const panel = gatePage.getByTestId('personalize-panel');
        await expect(stage).toBeVisible();
        const before = await gatePage.evaluate(() => {
            // offsetHeight (tinggi layout), bukan rect: animasi masuk
            // scale mengubah rect tanpa menggeser layout.
            const s = document.querySelector('[data-testid="hero-stage"]') as HTMLElement;
            const p = document.querySelector('[data-testid="personalize-panel"]') as HTMLElement;
            return { stageH: s.offsetHeight, panelH: p.offsetHeight };
        });
        await gatePage.getByTestId('personalize-input').fill(LONG_NAME);
        await expect(stage).toContainText('Bengkel Motor Berkah');
        await gatePage.waitForTimeout(800); // morph debounce selesai
        const after = await gatePage.evaluate(() => {
            const s = document.querySelector('[data-testid="hero-stage"]') as HTMLElement;
            const p = document.querySelector('[data-testid="personalize-panel"]') as HTMLElement;
            return {
                stageH: s.offsetHeight,
                panelH: p.offsetHeight,
                overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            };
        });
        expect(after.overflowX, 'tidak ada overflow horizontal').toBeLessThanOrEqual(1);
        expect(Math.abs(after.stageH - before.stageH), 'tinggi panggung stabil').toBeLessThanOrEqual(2);
        expect(Math.abs(after.panelH - before.panelH), 'tinggi panel stabil').toBeLessThanOrEqual(2);

        // CTA penutup membawa label yang sama panjangnya: tombol
        // terakhir "Buat website …" harus utuh di dalam viewport
        // tanpa overflow horizontal dokumen.
        const closing = await gatePage.evaluate(() => {
            // Jury13: CTA sticky ponsel membawa label yang sama;
            // yang dihitung di sini CTA hero + penutup saja.
            const links = Array.from(document.querySelectorAll('a[href="/register"]')).filter(
                (a) =>
                    a.textContent?.includes('Buat website') &&
                    !(a as HTMLElement).dataset.testid?.includes('sticky'),
            );
            const last = links[links.length - 1] as HTMLElement;
            last.scrollIntoView({ block: 'center', behavior: 'instant' });
            const rect = last.getBoundingClientRect();
            return {
                count: links.length,
                left: rect.left,
                right: rect.right,
                innerWidth: window.innerWidth,
                scrollW: last.scrollWidth,
                clientW: last.clientWidth,
                overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            };
        });
        expect(closing.count, 'CTA hero + penutup sama-sama personal').toBe(2);
        expect(closing.left, 'CTA penutup tidak keluar kiri').toBeGreaterThanOrEqual(0);
        expect(closing.right, 'CTA penutup tidak keluar kanan').toBeLessThanOrEqual(closing.innerWidth + 1);
        expect(closing.scrollW, 'label CTA penutup tidak overflow tombolnya').toBeLessThanOrEqual(closing.clientW + 1);
        expect(closing.overflowX, 'tidak ada overflow horizontal di CTA penutup').toBeLessThanOrEqual(1);
    });

    test('REG-JURY11: nama "$& {city}" tampil literal di subcopy', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        const stage = gatePage.getByTestId('hero-stage');
        await gatePage.getByTestId('personalize-input').fill('Toko $& {city}');
        // Pola pengganti String.replace ($&) dan placeholder di dalam
        // nama ({city}) tidak boleh ditafsirkan: kalimat subcopy harus
        // memuat nama persis seperti diketik.
        await expect(stage).toContainText('Toko $& {city} menyajikan hidangan rumahan di');
        await expect(stage).not.toContainText('{name} menyajikan');
    });

    test('REG-JURY11: ponsel — Enter menggulir panggung masuk viewport, mengetik tidak', async ({
        gatePage,
    }, testInfo) => {
        test.skip(!testInfo.project.name.startsWith('mobile'), 'reveal hanya di bawah lg');
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(600);
        const stageTop = () =>
            gatePage.evaluate(() => document.querySelector('[data-testid="hero-stage"]')!.getBoundingClientRect().top);
        const vh = await gatePage.evaluate(() => window.innerHeight);
        expect(await stageTop(), 'panggung mulai di bawah lipatan ponsel').toBeGreaterThan(vh);

        const input = gatePage.getByTestId('personalize-input');
        await input.click();
        await input.pressSequentially('Kopi Senja', { delay: 30 });
        await gatePage.waitForTimeout(600); // melewati debounce morph
        expect(await gatePage.evaluate(() => window.scrollY), 'mengetik tidak menggulir').toBeLessThanOrEqual(1);
        expect(await stageTop(), 'panggung masih di bawah lipatan sesudah mengetik').toBeGreaterThan(vh);

        await gatePage.keyboard.press('Enter');
        // Mendarat dekat scroll-padding header (88px), bukan sekadar
        // masuk viewport: luncuran yang dibatalkan CV di tengah
        // jalan (berhenti ~264px) harus terkoreksi.
        await expect
            .poll(stageTop, { message: 'Enter menggulir panggung masuk viewport', timeout: 5000 })
            .toBeLessThan(200);
        expect(await stageTop(), 'atas panggung di dalam viewport').toBeGreaterThanOrEqual(0);
        await expect(gatePage.getByTestId('hero-stage')).toContainText('Kopi Senja');
        // Fokus tetap di input: pengunjung bisa lanjut mengetik.
        expect(
            await gatePage.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.testid),
            'fokus tetap di input sesudah Enter',
        ).toBe('personalize-input');
    });

    test('REG-JURY11: ponsel — chip jenis menggulir panggung masuk dan tidak disentak balik pengawas fokus', async ({
        gatePage,
    }, testInfo) => {
        test.skip(!testInfo.project.name.startsWith('mobile'), 'reveal hanya di bawah lg');
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(600);
        const stageTop = () =>
            gatePage.evaluate(() => document.querySelector('[data-testid="hero-stage"]')!.getBoundingClientRect().top);
        const vh = await gatePage.evaluate(() => window.innerHeight);
        expect(await stageTop(), 'panggung mulai di bawah lipatan ponsel').toBeGreaterThan(vh);

        await gatePage.getByTestId('personalize-jenis-bengkel').click();
        await expect(gatePage.getByTestId('personalize-jenis-bengkel')).toHaveAttribute('aria-pressed', 'true');
        await expect
            .poll(stageTop, { message: 'chip jenis menggulir panggung masuk viewport', timeout: 5000 })
            .toBeLessThan(200);
        expect(await stageTop(), 'atas panggung di dalam viewport').toBeGreaterThanOrEqual(0);
        await expect(gatePage.getByTestId('hero-stage')).toContainText('Bengkel Sinar Jaya');
        // Fokus tetap di chip, dan tick pengawas fokus (250ms x6)
        // tidak menyentak scroll balik ke chip di luar viewport.
        await gatePage.waitForTimeout(1800);
        expect(await stageTop(), 'panggung tetap terlihat sesudah jendela pengawas fokus').toBeLessThan(vh);
        expect(
            await gatePage.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.testid),
            'fokus tetap di chip jenis',
        ).toBe('personalize-jenis-bengkel');
    });

    test('REG-JURY11: jalur keyboard penuh dan mengetik menghentikan auto-cycle', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(600);
        // Tab asli dari atas sampai input personalisasi.
        let onInput = false;
        for (let i = 0; i < 40 && !onInput; i++) {
            await gatePage.keyboard.press('Tab');
            onInput = await gatePage.evaluate(
                () => (document.activeElement as HTMLElement | null)?.dataset.testid === 'personalize-input',
            );
        }
        expect(onInput, 'input terjangkau Tab dari atas halaman').toBe(true);
        const ring = await gatePage.evaluate(() => {
            const el = document.activeElement as HTMLElement;
            const cs = getComputedStyle(el);
            return el.matches(':focus-visible') && (cs.boxShadow !== 'none' || cs.outlineStyle !== 'none');
        });
        expect(ring, 'ring fokus input terlihat').toBe(true);

        await gatePage.keyboard.type('Sate Madura');
        const stage = gatePage.getByTestId('hero-stage');
        await expect(stage).toContainText('Sate Madura');
        const chosen = await stage.getAttribute('data-active-template');

        // Tab lanjut ke chip jenis pertama yang belum aktif lalu aktifkan.
        let onChip = false;
        for (let i = 0; i < 12 && !onChip; i++) {
            await gatePage.keyboard.press('Tab');
            onChip = await gatePage.evaluate(
                () => (document.activeElement as HTMLElement | null)?.dataset.testid === 'personalize-jenis-bengkel',
            );
        }
        expect(onChip, 'chip jenis terjangkau Tab sesudah input').toBe(true);
        await gatePage.keyboard.press('Enter');
        await expect(gatePage.getByTestId('personalize-jenis-bengkel')).toHaveAttribute('aria-pressed', 'true');
        await expect(stage).toContainText('Sate Madura');

        // Lepas engagement: auto-cycle tidak boleh melawan pengunjung.
        await gatePage.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await gatePage.mouse.move(2, 2);
        await gatePage.waitForTimeout(6500);
        await expect(stage).toHaveAttribute('data-active-template', chosen ?? '');
    });

    test('REG-JURY11: reset mengembalikan demo Bu Siti', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        const stage = gatePage.getByTestId('hero-stage');
        await gatePage.getByTestId('personalize-input').fill('Kopi Senja');
        await gatePage.getByTestId('personalize-jenis-toko').click();
        await expect(stage).toContainText('Kopi Senja');
        await gatePage.getByTestId('personalize-reset').click();
        await expect(gatePage.getByTestId('personalize-input')).toHaveValue('');
        await expect(gatePage.getByTestId('personalize-jenis-kuliner')).toHaveAttribute('aria-pressed', 'true');
        await expect(stage).toContainText('Warung Makan Bu Siti');
        await expect(stage).toContainText('warung-makan-bu-siti.id');
    });

    test('REG-JURY11: ganti jenis tidak menimbulkan layout shift (tanpa filter) atau geser tinggi', async ({
        gatePage,
    }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.waitForTimeout(800); // animasi masuk selesai sebelum observer dipasang
        const heights = () =>
            gatePage.evaluate(() => {
                const s = document.querySelector('[data-testid="hero-stage"]') as HTMLElement;
                const p = document.querySelector('[data-testid="personalize-panel"]') as HTMLElement;
                return { stageH: s.offsetHeight, panelH: p.offsetHeight };
            });
        const before = await heights();
        // Tanpa filter hadRecentInput: klik chip memang input, tetapi
        // morph replay + reveal scroll sesudahnya tidak boleh
        // menggeser layout sama sekali — filter lama membuat asersi
        // ini nyaris vakum karena shift dalam 500ms sesudah klik
        // dibuang. Scroll reveal sendiri bukan layout shift.
        await gatePage.evaluate(() => {
            (window as unknown as { __shifts: number }).__shifts = 0;
            new PerformanceObserver((list) => {
                for (const entry of list.getEntries() as PerformanceEntry[]) {
                    const shift = entry as PerformanceEntry & { value: number };
                    (window as unknown as { __shifts: number }).__shifts += shift.value;
                }
            }).observe({ type: 'layout-shift', buffered: false });
        });
        await gatePage.getByTestId('personalize-jenis-klinik').click();
        await gatePage.waitForTimeout(1800); // morph + reveal scroll selesai
        const cls = await gatePage.evaluate(() => (window as unknown as { __shifts: number }).__shifts);
        expect(cls, 'CLS total (tanpa filter) sesudah ganti jenis + morph replay').toBeLessThanOrEqual(0.001);
        const after = await heights();
        expect(Math.abs(after.stageH - before.stageH), 'tinggi panggung stabil sesudah ganti jenis').toBeLessThanOrEqual(2);
        expect(Math.abs(after.panelH - before.panelH), 'tinggi panel stabil sesudah ganti jenis').toBeLessThanOrEqual(2);
    });

    test('REG-JURY11: kontrol morph — animasi WAAPI berjalan ~450ms sesudah isi (no-preference)', async ({
        gatePage,
    }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        // Debounce morph 350ms: sesudah isi animasi harus berjalan.
        // Ini kontrol bagi asersi reduced-motion di bawah — tanpa
        // kontrol, "0 animasi" bisa berarti sampling terlambat,
        // bukan morph dimatikan. Jury13 gate: sampling satu titik
        // pada 450ms tetap balapan di bawah beban VM (animasi belum
        // mulai/sudah selesai saat evaluate mendarat). Sampler
        // in-page interval dipasang sebelum isi, catat maksimum
        // sepanjang jendela; threshold >0 tidak berubah.
        await gatePage.evaluate(() => {
            const w = window as unknown as { __waapiMax: number };
            w.__waapiMax = 0;
            const t0 = performance.now();
            const timer = setInterval(() => {
                const layer = document.querySelector('[data-testid="hero-stage"] [data-active="true"]');
                if (layer) {
                    const n = Array.from(layer.querySelectorAll('[data-morph-stage]')).reduce(
                        (sum, el) => sum + el.getAnimations().length,
                        0,
                    );
                    w.__waapiMax = Math.max(w.__waapiMax, n);
                }
                if (performance.now() - t0 >= 12_000) clearInterval(timer);
            }, 10);
        });
        await gatePage.getByTestId('personalize-input').fill('Kopi Senja');
        await gatePage
            .waitForFunction(
                () => (window as unknown as { __waapiMax: number }).__waapiMax > 0,
                undefined,
                { timeout: 10_000 },
            )
            .catch(() => undefined);
        const animations = await gatePage.evaluate(
            () => (window as unknown as { __waapiMax: number }).__waapiMax,
        );
        expect(animations, 'morph WAAPI berjalan pada jendela sampling').toBeGreaterThan(0);
    });
});

test.describe('REG-JURY11 reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('REG-JURY11: reduced motion menukar seketika tanpa animasi morph', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'perilaku skema-independen; dicakup proyek light');
        await gatePage.goto('/', { waitUntil: 'load' });
        await gatePage.getByTestId('personalize-input').fill('Kopi Senja');
        const stage = gatePage.getByTestId('hero-stage');
        await expect(stage).toContainText('Kopi Senja');
        // Sampling di jendela morph yang sama dengan kontrol
        // no-preference (~450ms sesudah isi = debounce 350ms +
        // awal animasi), bukan sesudah animasi pasti selesai.
        await gatePage.waitForTimeout(450);
        const animations = await gatePage.evaluate(() => {
            const layer = document.querySelector('[data-testid="hero-stage"] [data-active="true"]');
            if (!layer) return -1;
            return Array.from(layer.querySelectorAll('[data-morph-stage]')).reduce(
                (sum, el) => sum + el.getAnimations().length,
                0,
            );
        });
        expect(animations, 'tidak ada animasi WAAPI pada grup morph').toBe(0);
        await expect(gatePage.getByTestId('personalize-announcement')).toHaveText(
            /Pratinjau website Kopi Senja ditampilkan/,
            { timeout: 3000 },
        );
    });
});
