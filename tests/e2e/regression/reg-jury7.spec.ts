import type { Page } from '@playwright/test';

import { test, expect, SA_STATE } from '../helpers';

// REG-JURY7 — header fit + focus evidence round (12 Dec 2026).
//
// Locks the six jury6 defects (JURY6-REPORT.md §4/§6) as executable
// specs:
//   1. Tenant desktop header: 9 nav items wrapped to two rows and the
//      brand truncated mid-word at 1440/1366/1024 in all templates.
//      The header now picks full/compact/burger from measured tenant
//      data (server estimate + client measurement); nav items never
//      wrap, brand truncation is designed (ellipsis + title + full
//      name in the accessible name).
//   2. Accordion focus: jury6 frame was blank (capture failure —
//      probe 12 Dec measured a strong two-tone inset ring, band-diff
//      ratio 0.58 at DPR2). Pixel-diff assertions now prove focus
//      visibility for accordion, template chip, and slider handle so
//      evidence never depends on a single frame again.
//   3. Harga add-on catalog: blank in full-page capture
//      (content-visibility + scroll-reveal pre-state), visible on a
//      real scroll-through. Asserted after scroll-through; the jury
//      shoot script settles by scrolling before full-page shots.
//   4. WhatsApp float overlapped hero CTAs at 390px (Minimalist
//      measured 13-42px² at load, more when settled; Creative covered
//      lead text). Float is icon-only on mobile, labelled pill on
//      desktop, and yields (fades out) while it would intersect a
//      hero/CTA-section primary action.
//   5. Tenant primary CTA hover was a -1px lift with no arrow and no
//      shade change on white/ink hero buttons. Now the landing hover
//      language per template: lift -2px + shadow + arrow nudge +3px.
//   6. Tenant CLS from Inter font-swap rewrap (jury6 relay:
//      Minimalist 0.006-0.008, Creative 0.014-0.018; local no-delay
//      Minimalist 0.0044). Per-family/per-weight metric-adjusted
//      fallbacks (Arial/Roboto/Noto Sans stacks) + 500 preload +
//      font-display:optional on text weights 400/500 (no late swap
//      at all for lead/nav/body; display weights 600/700/800 keep
//      swap on measured fallbacks). Known gap: iOS Safari has no
//      Arial/Roboto, so its fallback is unadjusted -apple-system —
//      optional covers 400/500 there, display-weight swap shift on
//      iOS is not measured by this spec (Chromium only).
//      Asserted with deterministically delayed woff2 (1500ms route
//      delay = swap after first paint, like the relay's ~2.1s font
//      arrival) so the spec measures fallback metric quality, not
//      network luck. Method mirrors jury5/6: mobile 390, CDP 4x CPU,
//      full scroll included, CLS from PerformanceObserver
//      layout-shift (hadRecentInput excluded).

const TENANT_SLUG = 'warung-makan-bu-siti';
const TEMPLATES = ['corporate', 'minimalist', 'creative'] as const;
type Template = (typeof TEMPLATES)[number];

async function gotoTenant(page: Page, template: Template): Promise<void> {
    const url =
        template === 'corporate'
            ? `/s/${TENANT_SLUG}`
            : `/s/${TENANT_SLUG}?preview=1&template=${template}`;
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded' });
    expect(resp?.status(), `tenant ${template} status`).toBe(200);
    await expect(page.locator(`body.tpl-${template}`), `template ${template} actually rendered`).toHaveCount(1);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(250);
}

interface HeaderMeasure {
    mode: string;
    navVisible: boolean;
    toggleVisible: boolean;
    rows: number;
    items: number;
    brandTruncated: boolean;
    brandClientWidth: number;
    brandTitle: string | null;
    brandName: string;
    barHeight: number;
    overflowX: number;
    theme: string | null;
}

async function measureHeader(page: Page): Promise<HeaderMeasure> {
    return page.evaluate(() => {
        const header = document.querySelector('header.site') as HTMLElement;
        const nav = document.querySelector('nav.main') as HTMLElement;
        const toggle = document.querySelector('.nav-toggle') as HTMLElement;
        const brand = document.querySelector('.brand') as HTMLElement;
        const brandSpan = brand.querySelector('span:not(.mark)') as HTMLElement;
        const items = [...nav.querySelectorAll('a')] as HTMLElement[];
        const navVisible = getComputedStyle(nav).display !== 'none';
        return {
            mode: header.className,
            navVisible,
            toggleVisible: getComputedStyle(toggle).display !== 'none',
            rows: navVisible ? new Set(items.map((a) => a.offsetTop)).size : 0,
            items: items.length,
            brandTruncated: brandSpan.scrollWidth > brandSpan.clientWidth + 1,
            brandClientWidth: brandSpan.clientWidth,
            brandTitle: brand.getAttribute('title'),
            brandName: (brandSpan.textContent ?? '').trim(),
            barHeight: Math.round((header.querySelector('.bar') as HTMLElement).getBoundingClientRect().height),
            overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            theme: document.documentElement.getAttribute('data-theme'),
        };
    });
}

function assertHeaderFits(
    m: HeaderMeasure,
    where: string,
    opts: { strict?: boolean; expectedTitle?: string } = {},
): void {
    expect(m.overflowX, `${where}: no horizontal overflow`).toBeLessThanOrEqual(1);
    expect(m.barHeight, `${where}: header bar is a single row (<=92px)`).toBeLessThanOrEqual(92);
    if (opts.strict) {
        // Known warung tenant: the designed outcome at desktop
        // widths is a visible one-row nav and an untruncated brand
        // in every template/scheme. Burger-at-1440 or an ellipsized
        // brand here is a regression, not a designed state — the
        // permissive form below is only for the mutated long-brand
        // case, where burger/ellipsis genuinely are designed.
        expect(m.navVisible, `${where}: nav visible (no burger) for known tenant`).toBe(true);
        expect(m.brandTruncated, `${where}: brand not truncated for known tenant`).toBe(false);
    }
    if (m.navVisible) {
        expect(m.items, `${where}: nav items present`).toBeGreaterThan(0);
        expect(m.rows, `${where}: nav items on one row, never wrapped`).toBe(1);
    } else {
        // Burger mode is a designed state, not a failure: the toggle
        // must be visible so the nav stays reachable.
        expect(m.toggleVisible, `${where}: burger mode shows nav toggle`).toBe(true);
    }
    if (m.brandTruncated) {
        // Designed truncation only: ellipsis with a readable minimum
        // and the full name available via title (the span text itself
        // is the full name, so the accessible name is never cut).
        expect(m.brandClientWidth, `${where}: truncated brand keeps >=72px visible`).toBeGreaterThanOrEqual(72);
        expect(m.brandTitle, `${where}: truncated brand carries full name in title`).toBe(
            opts.expectedTitle ?? m.brandName,
        );
    }
}

test.describe('REG-JURY7 tenant header fit', () => {
    test.use({ storageState: SA_STATE });

    for (const template of TEMPLATES) {
        test(`header composes at 1440/1366/1024: tenant-${template}`, async ({ gatePage }, testInfo) => {
            test.skip(
                !testInfo.project.name.startsWith('desktop'),
                'desktop header widths run in desktop projects (light+dark)',
            );
            const scheme = testInfo.project.name.endsWith('dark') ? 'dark' : 'light';
            for (const width of [1440, 1366, 1024]) {
                await gatePage.setViewportSize({ width, height: 900 });
                await gotoTenant(gatePage, template);
                const m = await measureHeader(gatePage);
                expect(m.theme, `${template}@${width}: tenant theme is ${scheme}`).toBe(scheme);
                assertHeaderFits(m, `${template}@${width}/${scheme}`, { strict: true });
            }
        });
    }

    test('header survives long brand + long nav labels (fully-dynamic)', async ({ gatePage }, testInfo) => {
        test.skip(!testInfo.project.name.startsWith('desktop'), 'desktop header widths run in desktop projects');
        // No long-brand tenant exists on production, and the gate must
        // not mutate production data. Mutating the rendered text nodes
        // exercises the same CSS + measurement path a real long-brand
        // tenant hits (the renderer emits plain text; layout decisions
        // derive from measured widths, not tenant identity). A local
        // fixture tenant with a 48-char brand covers the server-side
        // estimate in the jury7 work evidence.
        for (const width of [1440, 1024]) {
            await gatePage.setViewportSize({ width, height: 900 });
            await gotoTenant(gatePage, 'corporate');
            const before = await measureHeader(gatePage);
            await gatePage.evaluate(() => {
                const brandSpan = document.querySelector('.brand span:not(.mark)') as HTMLElement;
                brandSpan.textContent = 'Warung Makan Keluarga Besar Bu Siti dan Pak Haji Slamet';
                const labels = [
                    'Beranda Utama',
                    'Tentang Perusahaan Kami',
                    'Layanan Unggulan',
                    'Menu Andalan',
                    'Portofolio Pekerjaan',
                    'Galeri Foto',
                    'Testimoni Pelanggan',
                    'Artikel Terbaru',
                    'Hubungi Kami',
                ];
                document.querySelectorAll('nav.main a').forEach((a, i) => {
                    a.textContent = labels[i] ?? a.textContent;
                });
                window.dispatchEvent(new Event('resize'));
            });
            await gatePage.waitForTimeout(350);
            const m = await measureHeader(gatePage);
            // Title is server-rendered from the original tenant
            // name and the text mutation must not touch it: assert
            // against the real rendered title captured before the
            // mutation (not the mutated brand text — that made the
            // title assertion vacuous). The mutated span text is
            // the full long name, so the accessible name is whole.
            expect(m.brandTitle, `long-brand@${width}: title still the server-rendered name`).toBe(
                before.brandTitle,
            );
            expect(m.brandTitle, `long-brand@${width}: title present`).toBeTruthy();
            assertHeaderFits(m, `long-brand@${width}`, { expectedTitle: before.brandTitle ?? undefined });
        }
    });
});

// Pixel-diff focus evidence. Screenshots are clipped with padding so
// outer rings (chip, slider) are inside the frame; the accordion ring
// is inset. Diff = pixels whose max channel delta exceeds 24 (well
// above AA noise ~2, well below ring deltas measured 208-240).
// Thresholds are ~1/3 of the healthy values measured 12 Dec 2026
// (accordion band-diff 41,508 device px at DPR2 in a 24px band;
// chip/slider outer-ring diffs in the thousands at DPR2): a removed,
// clipped, or faded ring fails, AA variance does not.
async function clipDiffPx(page: Page, a: Buffer, b: Buffer): Promise<{ diff: number; maxDelta: number }> {
    return page.evaluate(
        async ([a64, b64]) => {
            const load = (s: string) =>
                new Promise<HTMLImageElement>((resolve, reject) => {
                    const img = new Image();
                    img.onload = () => resolve(img);
                    img.onerror = reject;
                    img.src = `data:image/png;base64,${s}`;
                });
            const [ia, ib] = await Promise.all([load(a64), load(b64)]);
            const w = Math.min(ia.width, ib.width);
            const h = Math.min(ia.height, ib.height);
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const g = canvas.getContext('2d') as CanvasRenderingContext2D;
            g.drawImage(ia, 0, 0);
            const da = g.getImageData(0, 0, w, h).data;
            g.clearRect(0, 0, w, h);
            g.drawImage(ib, 0, 0);
            const db = g.getImageData(0, 0, w, h).data;
            let diff = 0;
            let maxDelta = 0;
            for (let i = 0; i < da.length; i += 4) {
                const d = Math.max(
                    Math.abs(da[i] - db[i]),
                    Math.abs(da[i + 1] - db[i + 1]),
                    Math.abs(da[i + 2] - db[i + 2]),
                );
                if (d > 24) diff++;
                if (d > maxDelta) maxDelta = d;
            }
            return { diff, maxDelta };
        },
        [a.toString('base64'), b.toString('base64')] as const,
    );
}

async function focusClip(page: Page, selector: string): Promise<Buffer> {
    const box = await page.locator(selector).first().boundingBox();
    if (!box) throw new Error(`no bounding box for ${selector}`);
    const pad = 16;
    return page.screenshot({
        clip: {
            x: Math.max(0, box.x - pad),
            y: Math.max(0, box.y - pad),
            width: box.width + pad * 2,
            height: box.height + pad * 2,
        },
    });
}

async function tabTo(page: Page, selector: string, maxTabs = 120): Promise<boolean> {
    for (let i = 0; i < maxTabs; i++) {
        await page.keyboard.press('Tab');
        const hit = await page.evaluate((sel) => document.activeElement?.matches(sel) ?? false, selector);
        if (hit) return true;
    }
    return false;
}

test.describe('REG-JURY7 focus visibility (pixel diff)', () => {
    test('accordion, chip, and slider focus rings paint measurably', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name !== 'desktop-light', 'focus pixel evidence runs once, desktop-light');
        await gatePage.goto('/', { waitUntil: 'domcontentloaded' });
        await gatePage.waitForTimeout(1600);

        // Template chip (hero): outer Astryx ring + lift.
        expect(await tabTo(gatePage, '[data-testid^="hero-template-chip-"]', 40), 'chip reachable by Tab').toBe(true);
        await gatePage.waitForTimeout(300);
        const chipSel = await gatePage.evaluate(
            () => `[data-testid="${document.activeElement?.getAttribute('data-testid')}"]`,
        );
        const chipStyle = await gatePage.evaluate(() => {
            const cs = getComputedStyle(document.activeElement as Element);
            return { outline: cs.outlineStyle, shadow: cs.boxShadow };
        });
        expect(
            chipStyle.outline !== 'none' || chipStyle.shadow !== 'none',
            'chip computed focus indicator non-none',
        ).toBe(true);
        const chipFocus = await focusClip(gatePage, chipSel);
        await gatePage.evaluate(() => (document.activeElement as HTMLElement)?.blur());
        await gatePage.waitForTimeout(250);
        const chipBlur = await focusClip(gatePage, chipSel);
        const chipDiff = await clipDiffPx(gatePage, chipBlur, chipFocus);
        expect(chipDiff.diff, `chip focus pixel diff (${chipDiff.diff}px, maxDelta ${chipDiff.maxDelta})`).toBeGreaterThanOrEqual(400);
        expect(chipDiff.maxDelta, 'chip focus max channel delta').toBeGreaterThanOrEqual(80);

        // Accordion inactive panel button: inset two-tone ring over
        // the live preview (the jury6 blank frame).
        const accordion = gatePage.locator('.bnd-accordion-btn').first();
        await accordion.scrollIntoViewIfNeeded();
        await gatePage.waitForTimeout(700);
        await gatePage.evaluate(() => (document.activeElement as HTMLElement)?.blur());
        expect(await tabTo(gatePage, '.bnd-accordion-btn'), 'accordion button reachable by Tab').toBe(true);
        await gatePage.waitForTimeout(300);
        const accStyle = await gatePage.evaluate(() => {
            const el = document.activeElement as Element;
            const cs = getComputedStyle(el);
            const ring = el.querySelector('.bnd-accordion-ring');
            const rs = ring ? getComputedStyle(ring) : null;
            return { outline: cs.outlineStyle, shadow: cs.boxShadow, ringOpacity: rs?.opacity ?? null, ringShadow: rs?.boxShadow ?? null };
        });
        expect(
            accStyle.outline !== 'none' || accStyle.shadow !== 'none' || accStyle.ringShadow !== 'none',
            'accordion computed focus indicator non-none',
        ).toBe(true);
        expect(accStyle.ringOpacity, 'accordion ring overlay visible on focus').toBe('1');
        const accFocus = await focusClip(gatePage, '.bnd-accordion-btn');
        await gatePage.evaluate(() => (document.activeElement as HTMLElement)?.blur());
        await gatePage.waitForTimeout(250);
        const accBlur = await focusClip(gatePage, '.bnd-accordion-btn');
        const accDiff = await clipDiffPx(gatePage, accBlur, accFocus);
        expect(accDiff.diff, `accordion focus pixel diff (${accDiff.diff}px, maxDelta ${accDiff.maxDelta})`).toBeGreaterThanOrEqual(3000);
        expect(accDiff.maxDelta, 'accordion focus max channel delta').toBeGreaterThanOrEqual(80);

        // Before/after slider handle: outer ring + scale.
        const handle = gatePage.getByTestId('before-after-handle');
        await handle.scrollIntoViewIfNeeded();
        await gatePage.waitForTimeout(700);
        await gatePage.evaluate(() => (document.activeElement as HTMLElement)?.blur());
        expect(await tabTo(gatePage, '[data-testid="before-after-handle"]'), 'slider handle reachable by Tab').toBe(true);
        await gatePage.waitForTimeout(300);
        const sliderStyle = await gatePage.evaluate(() => {
            const cs = getComputedStyle(document.activeElement as Element);
            return { outline: cs.outlineStyle, shadow: cs.boxShadow };
        });
        expect(
            sliderStyle.outline !== 'none' || sliderStyle.shadow !== 'none',
            'slider computed focus indicator non-none',
        ).toBe(true);
        const sliderFocus = await focusClip(gatePage, '[data-testid="before-after-handle"]');
        await gatePage.evaluate(() => (document.activeElement as HTMLElement)?.blur());
        await gatePage.waitForTimeout(250);
        const sliderBlur = await focusClip(gatePage, '[data-testid="before-after-handle"]');
        const sliderDiff = await clipDiffPx(gatePage, sliderBlur, sliderFocus);
        expect(sliderDiff.diff, `slider focus pixel diff (${sliderDiff.diff}px, maxDelta ${sliderDiff.maxDelta})`).toBeGreaterThanOrEqual(300);
        expect(sliderDiff.maxDelta, 'slider focus max channel delta').toBeGreaterThanOrEqual(80);
    });
});

test.describe('REG-JURY7 harga add-on catalog', () => {
    test('catalog is visible after a real scroll-through', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name !== 'desktop-light', 'catalog visibility runs once, desktop-light');
        await gatePage.goto('/harga', { waitUntil: 'domcontentloaded' });
        await gatePage.waitForTimeout(1200);
        // Real-timing scroll-through (what a visitor does), not a
        // full-page capture: content-visibility sections render as
        // they approach the viewport and scroll-reveal settles.
        await gatePage.evaluate(async () => {
            const h = document.documentElement.scrollHeight;
            for (let y = 0; y < h; y += 500) {
                window.scrollTo(0, y);
                await new Promise((r) => setTimeout(r, 120));
            }
        });
        await gatePage.waitForTimeout(800);
        const catalog = gatePage.locator('.bnd-cv-addon-harga');
        await catalog.scrollIntoViewIfNeeded();
        await gatePage.waitForTimeout(600);
        const m = await catalog.evaluate((sec) => {
            const rect = sec.getBoundingClientRect();
            const priceLeaves = [...sec.querySelectorAll('*')].filter(
                (el) => el.children.length === 0 && /Rp[\d.]+/.test(el.textContent ?? ''),
            );
            const visiblePrices = priceLeaves.filter((el) => {
                const r = el.getBoundingClientRect();
                const cs = getComputedStyle(el);
                return r.height > 0 && cs.opacity !== '0' && cs.visibility !== 'hidden';
            }).length;
            // Reveal pre-state must have settled: no descendant stuck
            // at opacity 0 inside the catalog.
            const stuckHidden = [...sec.querySelectorAll('[data-reveal], [data-reveal-group] > *')].filter(
                (el) => getComputedStyle(el).opacity === '0',
            ).length;
            return { height: Math.round(rect.height), priceLeaves: priceLeaves.length, visiblePrices, stuckHidden };
        });
        expect(m.height, 'add-on catalog section has real height').toBeGreaterThan(400);
        expect(m.priceLeaves, 'add-on catalog lists priced add-ons').toBeGreaterThanOrEqual(10);
        expect(m.visiblePrices, 'add-on prices visible after scroll-through').toBe(m.priceLeaves);
        expect(m.stuckHidden, 'no catalog content stuck in reveal pre-state').toBe(0);
    });
});

test.describe('REG-JURY7 WhatsApp float clearance', () => {
    test.use({ storageState: SA_STATE });

    for (const template of TEMPLATES) {
        test(`WA float never covers hero/CTA-section primary at 390px: tenant-${template}`, async ({ gatePage }, testInfo) => {
            test.skip(!testInfo.project.name.startsWith('mobile'), 'WA clearance runs in mobile projects (390px)');
            await gotoTenant(gatePage, template);
            await gatePage.waitForTimeout(900); // wa-pop entrance finished
            // Steady-state sweep over the WHOLE page (hero actions +
            // CTA-section primary). A position only counts as clear
            // when the float is truly gone (visibility:hidden or
            // opacity ~0) — pointer-events:none alone applies
            // instantly while the float is still ~opaque fading
            // over the CTA, and skipping on it would mask a float
            // stuck visible-but-non-interactive. Where geometry
            // intersects, wait out the 250ms fade and re-measure:
            // the assertion is that the settled float never covers
            // a primary action (transient fade has pointer-events
            // off from the first frame, so clicks are never blocked).
            const sweep = await gatePage.evaluate(async () => {
                const wa = document.querySelector('.wa-float') as HTMLElement | null;
                if (!wa) return { present: false, maxOverlap: 0, atScroll: -1, sawVisible: false, visibleAgain: false };
                const ctas = [
                    ...document.querySelectorAll('.hero-actions .btn, .btn-primary'),
                ] as HTMLElement[];
                const overlap = () => {
                    const w = wa.getBoundingClientRect();
                    let max = 0;
                    for (const c of ctas) {
                        const b = c.getBoundingClientRect();
                        const ox = Math.max(0, Math.min(w.right, b.right) - Math.max(w.left, b.left));
                        const oy = Math.max(0, Math.min(w.bottom, b.bottom) - Math.max(w.top, b.top));
                        max = Math.max(max, ox * oy);
                    }
                    return max;
                };
                const settledClear = () => {
                    const cs = getComputedStyle(wa);
                    return cs.visibility === 'hidden' || Number.parseFloat(cs.opacity) <= 0.02;
                };
                const isVisible = () => {
                    const cs = getComputedStyle(wa);
                    return cs.visibility !== 'hidden' && Number.parseFloat(cs.opacity) >= 0.98;
                };
                let maxOverlap = 0;
                let atScroll = -1;
                let sawVisible = false;
                const maxY = document.documentElement.scrollHeight - window.innerHeight;
                for (let y = 0; y <= maxY; y += 50) {
                    window.scrollTo(0, y);
                    await new Promise((r) => setTimeout(r, 50));
                    if (isVisible()) sawVisible = true;
                    if (overlap() > 0 && !settledClear()) {
                        await new Promise((r) => setTimeout(r, 400)); // fade settles
                        if (!settledClear() && overlap() > maxOverlap) {
                            maxOverlap = overlap();
                            atScroll = y;
                        }
                    }
                }
                // The float must come back once clear of the CTAs —
                // a float that yields and never returns is a lost
                // contact path, not clearance.
                let visibleAgain = false;
                for (let y = 0; y <= maxY && !visibleAgain; y += 100) {
                    window.scrollTo(0, y);
                    await new Promise((r) => setTimeout(r, 400));
                    if (isVisible() && overlap() === 0) visibleAgain = true;
                }
                window.scrollTo(0, 0);
                return { present: true, maxOverlap: Math.round(maxOverlap), atScroll, sawVisible, visibleAgain };
            });
            expect(sweep.present, `${template}: WA float present`).toBe(true);
            expect(
                sweep.maxOverlap,
                `${template}: settled WA float / primary CTA overlap across full-page sweep (worst at scrollY=${sweep.atScroll})`,
            ).toBe(0);
            expect(sweep.sawVisible, `${template}: WA float visible somewhere during sweep`).toBe(true);
            expect(sweep.visibleAgain, `${template}: WA float visible again clear of CTAs`).toBe(true);
        });
    }

    // B1 (reviewer blocker): wa-yield used visibility:hidden, so
    // scrolling while the float held keyboard focus dropped focus
    // to <body>. The float must never yield while focused.
    test('WA float keeps keyboard focus when scrolled over CTA section', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile-light', 'WA focus guard runs once, mobile-light 390px');
        await gotoTenant(gatePage, 'corporate');
        await gatePage.waitForTimeout(900);
        // No production tenant has a kind-cta section and no real
        // primary CTA reaches the float's x-range at 390px (measured
        // 12 Dec 2026: right edges <=253 vs float x=322), so the
        // intersection is created the fully-dynamic way: a long CTA
        // label on a below-fold primary (contact submit), same
        // rationale as the long-brand header mutation. Yield targets
        // cover every .btn-primary, so this exercises the real path.
        await gatePage.evaluate(() => {
            const cta = document.querySelector(
                '.kind-cta .btn-primary, .kind-contact .btn-primary',
            ) as HTMLElement;
            if (cta.firstChild) cta.firstChild.textContent = 'Kirim Pesan & Tanya Promo Hari Ini ';
            window.dispatchEvent(new Event('resize'));
        });
        await gatePage.waitForTimeout(400);
        // Scroll clear of CTAs first so the float is visible and
        // focusable, then focus it as a keyboard user would land.
        const focused = await gatePage.evaluate(async () => {
            const wa = document.querySelector('.wa-float') as HTMLElement;
            const maxY = document.documentElement.scrollHeight - window.innerHeight;
            for (let y = 0; y <= maxY; y += 100) {
                window.scrollTo(0, y);
                await new Promise((r) => setTimeout(r, 400));
                const cs = getComputedStyle(wa);
                if (cs.visibility !== 'hidden' && Number.parseFloat(cs.opacity) >= 0.98) break;
            }
            wa.focus();
            return document.activeElement === wa;
        });
        expect(focused, 'WA float focusable when clear of CTAs').toBe(true);
        // Scroll so the CTA-section primary sits exactly under the
        // float — the intersection that used to trigger wa-yield.
        await gatePage.evaluate(() => {
            const wa = document.querySelector('.wa-float') as HTMLElement;
            const cta = document.querySelector('.kind-cta .btn-primary, .kind-contact .btn-primary') as HTMLElement;
            const w = wa.getBoundingClientRect();
            const b = cta.getBoundingClientRect();
            const target =
                window.scrollY + b.top + b.height / 2 - (w.top + w.height / 2);
            window.scrollTo(0, target);
        });
        await gatePage.waitForTimeout(600); // yield check + fade would have run
        const state = await gatePage.evaluate(() => {
            const wa = document.querySelector('.wa-float') as HTMLElement;
            const cta = document.querySelector('.kind-cta .btn-primary, .kind-contact .btn-primary') as HTMLElement;
            const w = wa.getBoundingClientRect();
            const b = cta.getBoundingClientRect();
            const ox = Math.max(0, Math.min(w.right, b.right) - Math.max(w.left, b.left));
            const oy = Math.max(0, Math.min(w.bottom, b.bottom) - Math.max(w.top, b.top));
            const cs = getComputedStyle(wa);
            return {
                intersects: ox * oy > 0,
                focused: document.activeElement === wa,
                activeTag: document.activeElement?.tagName ?? null,
                yielded: wa.classList.contains('wa-yield'),
                visibility: cs.visibility,
                opacity: cs.opacity,
            };
        });
        expect(state.intersects, 'test actually scrolled float over CTA-section primary').toBe(true);
        expect(state.focused, `focus stays on WA float (activeElement=${state.activeTag})`).toBe(true);
        expect(state.yielded, 'focused WA float does not yield').toBe(false);
        expect(state.visibility, 'focused WA float stays visible').toBe('visible');
        expect(Number.parseFloat(state.opacity), 'focused WA float stays opaque').toBeGreaterThan(0.98);
        // Same position without focus: the float MUST yield, proving
        // the guard above is focus-specific, not yield being broken.
        await gatePage.evaluate(() => (document.activeElement as HTMLElement)?.blur());
        await gatePage.evaluate(() => window.dispatchEvent(new Event('resize')));
        await gatePage.waitForTimeout(600);
        const blurred = await gatePage.evaluate(() => {
            const wa = document.querySelector('.wa-float') as HTMLElement;
            return { yielded: wa.classList.contains('wa-yield'), visibility: getComputedStyle(wa).visibility };
        });
        expect(blurred.yielded, 'unfocused WA float yields over the same CTA').toBe(true);
    });

    // B1 sibling: header mode flipping to burger (resize/font-load
    // re-measure) hid nav.main while focus was inside it, dropping
    // focus to <body>. Focus must hand off to the burger toggle.
    test('header burger flip hands focus to nav toggle, not body', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name !== 'desktop-light', 'header focus handoff runs once, desktop-light');
        await gatePage.setViewportSize({ width: 1440, height: 900 });
        await gotoTenant(gatePage, 'corporate');
        const focused = await gatePage.evaluate(() => {
            const link = document.querySelector('nav.main a') as HTMLElement;
            link.focus();
            return document.activeElement === link;
        });
        expect(focused, 'nav link focused at 1440').toBe(true);
        // Force the burger flip the way a real long-brand tenant +
        // narrower window does: long brand/labels, resize to 1024.
        await gatePage.evaluate(() => {
            const brandSpan = document.querySelector('.brand span:not(.mark)') as HTMLElement;
            brandSpan.textContent = 'Warung Makan Keluarga Besar Bu Siti dan Pak Haji Slamet';
            const labels = [
                'Beranda Utama',
                'Tentang Perusahaan Kami',
                'Layanan Unggulan',
                'Menu Andalan',
                'Portofolio Pekerjaan',
                'Galeri Foto',
                'Testimoni Pelanggan',
                'Artikel Terbaru',
                'Hubungi Kami',
            ];
            document.querySelectorAll('nav.main a').forEach((a, i) => {
                a.textContent = labels[i] ?? a.textContent;
            });
        });
        await gatePage.setViewportSize({ width: 1024, height: 900 });
        await gatePage.waitForTimeout(500); // resize debounce 80ms + measure
        const state = await gatePage.evaluate(() => {
            const header = document.querySelector('header.site') as HTMLElement;
            const toggle = document.querySelector('.nav-toggle') as HTMLElement;
            return {
                burger: header.classList.contains('nav-burger'),
                activeIsToggle: document.activeElement === toggle,
                activeTag: document.activeElement?.tagName ?? null,
                activeClass: (document.activeElement as HTMLElement)?.className ?? null,
            };
        });
        expect(state.burger, 'header actually flipped to burger').toBe(true);
        expect(
            state.activeIsToggle,
            `focus handed to burger toggle (activeElement=${state.activeTag}.${state.activeClass})`,
        ).toBe(true);
    });
});

test.describe('REG-JURY7 tenant primary CTA hover', () => {
    test.use({ storageState: SA_STATE, reducedMotion: 'no-preference' });

    for (const template of TEMPLATES) {
        test(`primary CTA lift + shadow + arrow: tenant-${template}`, async ({ gatePage }, testInfo) => {
            test.skip(testInfo.project.name !== 'desktop-light', 'CTA hover runs once, desktop-light');
            await gotoTenant(gatePage, template);
            const cta = gatePage.locator('.hero-actions .btn-primary').first();
            await cta.scrollIntoViewIfNeeded();
            await gatePage.mouse.move(0, 0);
            await gatePage.waitForTimeout(300);
            const before = await cta.evaluate((el) => {
                const cs = getComputedStyle(el);
                const arrow = el.querySelector('.btn-arrow');
                return {
                    transform: cs.transform,
                    shadow: cs.boxShadow,
                    hasArrow: !!arrow,
                    arrowTransform: arrow ? getComputedStyle(arrow).transform : null,
                };
            });
            expect(before.hasArrow, `${template}: primary CTA carries an arrow`).toBe(true);
            await cta.hover();
            await gatePage.waitForTimeout(350);
            const after = await cta.evaluate((el) => {
                const cs = getComputedStyle(el);
                const arrow = el.querySelector('.btn-arrow');
                return {
                    transform: cs.transform,
                    shadow: cs.boxShadow,
                    arrowTransform: arrow ? getComputedStyle(arrow).transform : null,
                };
            });
            const ty = (t: string) => {
                const m = t.match(/matrix\(([^)]+)\)/);
                return m ? Number.parseFloat(m[1].split(',')[5]) : 0;
            };
            const tx = (t: string | null) => {
                const m = t?.match(/matrix\(([^)]+)\)/);
                return m ? Number.parseFloat(m[1].split(',')[4]) : 0;
            };
            expect(ty(after.transform), `${template}: hover lift translateY <= -2px (got ${after.transform})`).toBeLessThanOrEqual(-2);
            expect(after.shadow, `${template}: hover shadow present`).not.toBe('none');
            expect(after.shadow, `${template}: hover shadow differs from rest`).not.toBe(before.shadow);
            expect(
                tx(after.arrowTransform) - tx(before.arrowTransform),
                `${template}: arrow nudges +3px on hover (got ${after.arrowTransform})`,
            ).toBeGreaterThanOrEqual(2);
        });

        // S1: keyboard focus must show the two-tone 4px ring AND
        // the lift shadow combined — the hover shadow rule used to
        // override the designed ring on :focus-visible.
        test(`primary CTA keyboard focus ring + lift: tenant-${template}`, async ({ gatePage }, testInfo) => {
            test.skip(
                !testInfo.project.name.startsWith('desktop'),
                'CTA focus ring runs in desktop projects (light+dark)',
            );
            const scheme = testInfo.project.name.endsWith('dark') ? 'dark' : 'light';
            await gotoTenant(gatePage, template);
            await gatePage.mouse.move(0, 0);
            expect(
                await tabTo(gatePage, '.hero-actions .btn-primary', 60),
                `${template}/${scheme}: hero primary CTA reachable by Tab`,
            ).toBe(true);
            await gatePage.waitForTimeout(350); // lift transition settles
            const shadow = await gatePage.evaluate(
                () => getComputedStyle(document.activeElement as Element).boxShadow,
            );
            expect(
                shadow,
                `${template}/${scheme}: focus box-shadow carries 4px ring component (got ${shadow})`,
            ).toContain('0px 0px 0px 4px');
            // Ring is combined with a lift/offset shadow, not alone:
            // a second shadow component follows the 4px ring.
            expect(
                shadow,
                `${template}/${scheme}: focus shadow combines ring + lift (got ${shadow})`,
            ).toMatch(/0px 0px 0px 4px, (rgb|rgba|color)\(/);
        });
    }
});

test.describe('REG-JURY7 tenant CLS (delayed font swap)', () => {
    test.use({ storageState: SA_STATE });

    for (const template of TEMPLATES) {
        test(`CLS <= 0.002 with 1500ms-delayed Inter: tenant-${template}`, async ({ gatePage }, testInfo) => {
            test.skip(!testInfo.project.name.startsWith('mobile'), 'CLS method is mobile 390 (jury5/6)');
            await gatePage.route('**/*.woff2', async (route) => {
                await new Promise((r) => setTimeout(r, 1500));
                await route.continue();
            });
            const cdp = await gatePage.context().newCDPSession(gatePage);
            await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
            await gatePage.addInitScript(() => {
                const w = window as unknown as { __cls: number };
                w.__cls = 0;
                new PerformanceObserver((list) => {
                    for (const e of list.getEntries() as PerformanceEntry[]) {
                        const shift = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
                        if (!shift.hadRecentInput) w.__cls += shift.value;
                    }
                }).observe({ type: 'layout-shift', buffered: true });
            });
            await gotoTenant(gatePage, template);
            await gatePage.waitForTimeout(2800); // swap lands ~1.5s after request
            await gatePage.evaluate(async () => {
                const h = document.documentElement.scrollHeight;
                for (let y = 0; y < h; y += 400) {
                    window.scrollTo(0, y);
                    await new Promise((r) => setTimeout(r, 80));
                }
                window.scrollTo(0, 0);
            });
            await gatePage.waitForTimeout(700);
            const cls = await gatePage.evaluate(
                () => (window as unknown as { __cls: number }).__cls,
            );
            expect(cls, `${template}: CLS with delayed font swap + full scroll`).toBeLessThanOrEqual(0.002);
        });
    }
});
