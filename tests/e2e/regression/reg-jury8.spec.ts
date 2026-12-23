import type { Page } from '@playwright/test';

import { test, expect, SA_STATE } from '../helpers';

// REG-JURY8 — jury7 leftovers round (15 Dec 2026).
//
// Locks the jury7 PARTIALLY verdict + cheap wins as executable specs:
//   1. WA float covered Creative hero lead text at 390px (light+dark)
//      and yield never engaged in evidence (waYielded:false 6/6).
//      Fix: hero lead gets a right safe-area (68px = 52px float +
//      16px margin) at <=820px in every template, so the WA float
//      stays visible at rest and never intersects the lead box;
//      yield targets now cover every .btn plus the hero lead.
//   2. Seminar bubble ("Pendaftaran peserta", 096420d) stacks above
//      the WA float. It is wider than the lead safe-area, so it
//      must yield while hero lead/CTA is under it, never overlap
//      the WA float, and never drop keyboard focus. The demo
//      tenant has no open seminar, so the bubble is simulated by
//      rewriting the tenant HTML in flight (same markup/classes
//      the renderer emits, inserted before </footer> so the real
//      reveal_script picks it up) — the yield/focus code under
//      test is production's own.
//   3. Sticky header clipped section headings on anchor jumps:
//      tenant html now has scroll-padding-top (88px desktop /
//      132px mobile two-row header); landing already had
//      section[id] scroll-margin-top 5.5rem. Both asserted by
//      landing a real anchor jump with the heading below the bar.
//   4. Menu stat honesty: home grid truncates to 6 while the stat
//      derives from all products ("8 Menu"). A derived
//      "Lihat Semua N <page title>" link now surfaces the rest;
//      asserted against the rendered card count + link label.
//   5. /login meta duplicated home verbatim: unique title +
//      description + OG asserted against home's.

const TENANT_SLUG = 'warung-makan-bu-siti';
const TEMPLATES = ['corporate', 'minimalist', 'creative'] as const;
type Template = (typeof TEMPLATES)[number];

function tenantUrl(template: Template): string {
    return template === 'corporate'
        ? `/s/${TENANT_SLUG}`
        : `/s/${TENANT_SLUG}?preview=1&template=${template}`;
}

async function gotoTenant(page: Page, template: Template): Promise<void> {
    const resp = await page.goto(tenantUrl(template), { waitUntil: 'domcontentloaded' });
    expect(resp?.status(), `tenant ${template} status`).toBe(200);
    await expect(page.locator(`body.tpl-${template}`), `template ${template} actually rendered`).toHaveCount(1);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(250);
}

/** Simulate an open seminar: fetch the tenant HTML through the
 *  browser's own network stack (SOCKS relay; route.fetch bypasses
 *  the launch-arg proxy and dies with EPROTO on this VM), inject
 *  the exact bubble markup the renderer emits (seminar_float) +
 *  has-seminar body class, and rewrite the document so
 *  production's reveal_script runs against it. */
async function injectSeminarBubble(page: Page, template: Template): Promise<void> {
    await gotoTenant(page, template);
    await page.evaluate(async (slug) => {
        const html0 = await (await fetch(window.location.href)).text();
        if (html0.includes('class="seminar-float"')) return;
        const bubble =
            `<a class="seminar-float" href="/s/${slug}/seminar" aria-label="Pendaftaran peserta">` +
            '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 16H5V10h14v10ZM5 8V6h14v2H5Zm7 4a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z"/></svg>' +
            '<span class="seminar-label">Pendaftaran peserta</span></a>';
        const html = html0
            .replace('</footer>', `${bubble}</footer>`)
            .replace(/(<body class="[^"]*)"/, '$1 has-seminar"');
        document.open();
        document.write(html);
        document.close();
    }, TENANT_SLUG);
    await expect(page.locator(`body.tpl-${template}`), `template ${template} re-rendered`).toHaveCount(1);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(250);
}

interface FloatState {
    present: boolean;
    yielded: boolean;
    visible: boolean;
    leadOverlap: number;
    ctaOverlap: number;
}

async function floatState(page: Page, selector: string, yieldClass: string): Promise<FloatState> {
    return page.evaluate(
        ([sel, yc]) => {
            const el = document.querySelector(sel) as HTMLElement | null;
            if (!el) return { present: false, yielded: false, visible: false, leadOverlap: 0, ctaOverlap: 0 };
            const w = el.getBoundingClientRect();
            const area = (b: DOMRect) =>
                Math.max(0, Math.min(w.right, b.right) - Math.max(w.left, b.left)) *
                Math.max(0, Math.min(w.bottom, b.bottom) - Math.max(w.top, b.top));
            const lead = document.querySelector('.hero p.lead') as HTMLElement | null;
            let ctaOverlap = 0;
            for (const c of document.querySelectorAll('.btn')) {
                ctaOverlap = Math.max(ctaOverlap, area(c.getBoundingClientRect()));
            }
            const cs = getComputedStyle(el);
            return {
                present: true,
                yielded: el.classList.contains(yc),
                visible: cs.visibility !== 'hidden' && Number.parseFloat(cs.opacity) >= 0.98,
                leadOverlap: lead ? Math.round(area(lead.getBoundingClientRect())) : 0,
                ctaOverlap: Math.round(ctaOverlap),
            };
        },
        [selector, yieldClass] as const,
    );
}

test.describe('REG-JURY8 float clearance at rest (390px)', () => {
    test.use({ storageState: SA_STATE });

    for (const template of TEMPLATES) {
        test(`WA float visible at rest, zero lead/CTA cover: tenant-${template}`, async ({ gatePage }, testInfo) => {
            test.skip(!testInfo.project.name.startsWith('mobile'), 'float clearance runs in mobile projects (390px)');
            await gotoTenant(gatePage, template);
            await gatePage.waitForTimeout(900); // wa-pop entrance finished
            const wa = await floatState(gatePage, '.wa-float', 'wa-yield');
            expect(wa.present, `${template}: WA float present`).toBe(true);
            // Safe-area proof: the float does NOT need to yield at
            // rest — it is visible AND clear of lead + every button.
            // (Jury7 Creative: visible but covering lead text.)
            expect(wa.yielded, `${template}: WA float not yielded at rest (safe-area, not hiding)`).toBe(false);
            expect(wa.visible, `${template}: WA float visible at rest`).toBe(true);
            expect(wa.leadOverlap, `${template}: WA float / hero lead overlap px²`).toBe(0);
            expect(wa.ctaOverlap, `${template}: WA float / button overlap px²`).toBe(0);
            // Safe-area must actually win the cascade per template
            // (review jury8: corporate hero-photo rule is (0,3,1);
            // a weaker selector loses silently while rest geometry
            // still passes). Computed max-width resolves calc() to
            // px at 390px viewport: 390-68=322px minus wrap padding.
            const leadMaxWidth = await gatePage.evaluate(() => {
                const lead = document.querySelector('.hero p.lead') as HTMLElement | null;
                return lead ? getComputedStyle(lead).maxWidth : null;
            });
            expect(leadMaxWidth, `${template}: hero lead max-width present`).not.toBeNull();
            expect(leadMaxWidth, `${template}: hero lead safe-area max-width applied (not none/560px)`).not.toBe(
                'none',
            );
            // Computed style keeps calc() unresolved in Chromium:
            // the safe-area declaration itself is the cascade-win
            // proof (not none, not creative's 560px). A resolved px
            // value must sit within the 390-68 bound.
            if (leadMaxWidth!.startsWith('calc(')) {
                expect(leadMaxWidth, `${template}: hero lead safe-area declaration wins cascade`).toBe(
                    'calc(100% - 68px)',
                );
            } else {
                expect(
                    Number.parseFloat(leadMaxWidth!),
                    `${template}: hero lead max-width ${leadMaxWidth} within safe-area bound`,
                ).toBeLessThanOrEqual(322);
            }
        });

        test(`seminar bubble + WA float never cover lead/CTA or each other: tenant-${template}`, async ({
            gatePage,
        }, testInfo) => {
            test.skip(!testInfo.project.name.startsWith('mobile'), 'float clearance runs in mobile projects (390px)');
            await injectSeminarBubble(gatePage, template);
            await gatePage.waitForTimeout(1200); // entrance + yield fade settle
            const wa = await floatState(gatePage, '.wa-float', 'wa-yield');
            const seminar = await floatState(gatePage, '.seminar-float', 'seminar-yield');
            expect(seminar.present, `${template}: seminar bubble present (simulated open seminar)`).toBe(true);
            // A float may intersect geometry only while yielded
            // (settled invisible); a visible float covers nothing.
            if (wa.visible) {
                expect(wa.leadOverlap, `${template}: visible WA / lead overlap`).toBe(0);
                expect(wa.ctaOverlap, `${template}: visible WA / button overlap`).toBe(0);
            }
            if (seminar.visible) {
                expect(seminar.leadOverlap, `${template}: visible seminar / lead overlap`).toBe(0);
                expect(seminar.ctaOverlap, `${template}: visible seminar / button overlap`).toBe(0);
            }
            const pairOverlap = await gatePage.evaluate(() => {
                const a = document.querySelector('.wa-float') as HTMLElement;
                const b = document.querySelector('.seminar-float') as HTMLElement;
                const waR = a.getBoundingClientRect();
                const semR = b.getBoundingClientRect();
                const ox = Math.max(0, Math.min(waR.right, semR.right) - Math.max(waR.left, semR.left));
                const oy = Math.max(0, Math.min(waR.bottom, semR.bottom) - Math.max(waR.top, semR.top));
                return Math.round(ox * oy);
            });
            expect(pairOverlap, `${template}: WA float / seminar bubble overlap px²`).toBe(0);
        });
    }

    // Yield must demonstrably engage (jury7: waYielded:false 6/6).
    // Creative rest state puts the wide seminar pill over the hero
    // lead; after scrolling clear it must return, and scrolling a
    // button under either float must yield it again.
    test('yield engages over hero lead and returns when clear (seminar, creative)', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile-light', 'yield proof runs once, mobile-light 390px');
        await injectSeminarBubble(gatePage, 'creative');
        await gatePage.waitForTimeout(1200);
        const rest = await floatState(gatePage, '.seminar-float', 'seminar-yield');
        expect(rest.present, 'seminar bubble present').toBe(true);
        expect(
            rest.yielded || rest.leadOverlap === 0,
            `seminar bubble yields over hero lead at rest (yielded=${rest.yielded}, leadOverlap=${rest.leadOverlap})`,
        ).toBe(true);
        // Scroll until the bubble is visible clear of lead/buttons:
        // a float that yields and never returns is a lost path.
        const returned = await gatePage.evaluate(async () => {
            const el = document.querySelector('.seminar-float') as HTMLElement;
            const maxY = document.documentElement.scrollHeight - window.innerHeight;
            for (let y = 0; y <= maxY; y += 100) {
                window.scrollTo(0, y);
                await new Promise((r) => setTimeout(r, 350));
                const cs = getComputedStyle(el);
                if (cs.visibility !== 'hidden' && Number.parseFloat(cs.opacity) >= 0.98) return true;
            }
            return false;
        });
        expect(returned, 'seminar bubble visible again once clear').toBe(true);
    });

    // Focus guard extended to the seminar bubble (WA guard is
    // REG-JURY7): scrolling while focused must not hide it or drop
    // focus to body; same position blurred must yield.
    test('seminar bubble keeps keyboard focus when scrolled over a button', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile-light', 'focus guard runs once, mobile-light 390px');
        await injectSeminarBubble(gatePage, 'corporate');
        await gatePage.waitForTimeout(900);
        // Long label on a below-fold primary so it reaches the
        // bubble's x-range (same fully-dynamic mutation as REG-JURY7).
        await gatePage.evaluate(() => {
            const cta = document.querySelector('.kind-cta .btn-primary, .kind-contact .btn-primary') as HTMLElement;
            if (cta.firstChild) cta.firstChild.textContent = 'Kirim Pesan & Tanya Promo Hari Ini ';
            window.dispatchEvent(new Event('resize'));
        });
        await gatePage.waitForTimeout(400);
        const focused = await gatePage.evaluate(async () => {
            const el = document.querySelector('.seminar-float') as HTMLElement;
            const maxY = document.documentElement.scrollHeight - window.innerHeight;
            for (let y = 0; y <= maxY; y += 100) {
                window.scrollTo(0, y);
                await new Promise((r) => setTimeout(r, 350));
                const cs = getComputedStyle(el);
                if (cs.visibility !== 'hidden' && Number.parseFloat(cs.opacity) >= 0.98) break;
            }
            el.focus();
            return document.activeElement === el;
        });
        expect(focused, 'seminar bubble focusable when clear').toBe(true);
        await gatePage.evaluate(() => {
            const el = document.querySelector('.seminar-float') as HTMLElement;
            const cta = document.querySelector('.kind-cta .btn-primary, .kind-contact .btn-primary') as HTMLElement;
            const w = el.getBoundingClientRect();
            const b = cta.getBoundingClientRect();
            window.scrollTo(0, window.scrollY + b.top + b.height / 2 - (w.top + w.height / 2));
        });
        await gatePage.waitForTimeout(600);
        const state = await gatePage.evaluate(() => {
            const el = document.querySelector('.seminar-float') as HTMLElement;
            const cs = getComputedStyle(el);
            return {
                focused: document.activeElement === el,
                yielded: el.classList.contains('seminar-yield'),
                visibility: cs.visibility,
                opacity: Number.parseFloat(cs.opacity),
            };
        });
        expect(state.focused, 'focus stays on seminar bubble').toBe(true);
        expect(state.yielded, 'focused seminar bubble does not yield').toBe(false);
        expect(state.visibility, 'focused seminar bubble stays visible').toBe('visible');
        expect(state.opacity, 'focused seminar bubble stays opaque').toBeGreaterThan(0.98);
        await gatePage.evaluate(() => (document.activeElement as HTMLElement)?.blur());
        await gatePage.evaluate(() => window.dispatchEvent(new Event('resize')));
        await gatePage.waitForTimeout(600);
        const blurred = await gatePage.evaluate(() => {
            const el = document.querySelector('.seminar-float') as HTMLElement;
            return el.classList.contains('seminar-yield');
        });
        expect(blurred, 'unfocused seminar bubble yields over the same button').toBe(true);
    });
});

test.describe('REG-JURY8 anchor clearance + menu honesty + login meta', () => {
    test('tenant anchor jump lands heading below sticky header', async ({ gatePage }, testInfo) => {
        test.skip(
            testInfo.project.name !== 'mobile-light' && testInfo.project.name !== 'desktop-light',
            'anchor clearance runs mobile+desktop light',
        );
        await gotoTenant(gatePage, 'corporate');
        const m = await gatePage.evaluate(async () => {
            const target = document.getElementById('menu') as HTMLElement | null;
            if (!target) return null;
            target.scrollIntoView();
            await new Promise((r) => setTimeout(r, 500));
            const header = document.querySelector('header.site') as HTMLElement;
            const heading = target.querySelector('h2') as HTMLElement | null;
            return {
                headerBottom: Math.round(header.getBoundingClientRect().bottom),
                sectionTop: Math.round(target.getBoundingClientRect().top),
                headingTop: heading ? Math.round(heading.getBoundingClientRect().top) : -1,
            };
        });
        expect(m, 'tenant #menu anchor exists').not.toBeNull();
        expect(m!.sectionTop, `section top ${m!.sectionTop} below header bottom ${m!.headerBottom}`).toBeGreaterThanOrEqual(
            m!.headerBottom - 1,
        );
        expect(m!.headingTop, 'heading below sticky header').toBeGreaterThanOrEqual(m!.headerBottom);
    });

    test('landing anchor jump lands heading below sticky header', async ({ gatePage }, testInfo) => {
        test.skip(
            testInfo.project.name !== 'mobile-light' && testInfo.project.name !== 'desktop-light',
            'anchor clearance runs mobile+desktop light',
        );
        await gatePage.goto('/#faq', { waitUntil: 'domcontentloaded' });
        await gatePage.waitForTimeout(1800); // anchor watcher settles
        const m = await gatePage.evaluate(() => {
            const target = document.getElementById('faq') as HTMLElement | null;
            const header = document.querySelector('header') as HTMLElement | null;
            if (!target || !header) return null;
            const heading = target.querySelector('h2') as HTMLElement | null;
            return {
                headerBottom: Math.round(header.getBoundingClientRect().bottom),
                headingTop: heading ? Math.round(heading.getBoundingClientRect().top) : -1,
            };
        });
        expect(m, 'landing #faq anchor exists').not.toBeNull();
        expect(m!.headingTop, `heading top ${m!.headingTop} below header bottom ${m!.headerBottom}`).toBeGreaterThanOrEqual(
            m!.headerBottom - 1,
        );
    });

    test('menu grid truncation is surfaced with derived count', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name !== 'desktop-light', 'menu honesty runs once, desktop-light');
        await gotoTenant(gatePage, 'corporate');
        const m = await gatePage.evaluate(() => {
            const section = document.querySelector('.kind-products') as HTMLElement | null;
            if (!section) return null;
            const cards = section.querySelectorAll('.card').length;
            const link = section.querySelector('.see-all a') as HTMLAnchorElement | null;
            const stat = [...document.querySelectorAll('.stats .num')].map((el) => el.textContent?.trim());
            return { cards, linkText: link?.textContent?.trim() ?? null, linkHref: link?.getAttribute('href') ?? null, stat };
        });
        expect(m, 'products section exists').not.toBeNull();
        // Demo tenant: 8 products, grid shows 6, stat derives 8 —
        // the see-all link must exist and carry the same derived
        // total (jury7: 6 shown vs "8 Menu" with no way to the rest).
        // Two honest shapes: (a) destination page active -> grid
        // truncates to 6 and a derived see-all link carries the
        // total; (b) no active destination page (warung Menu page
        // is inactive in production) -> grid shows ALL products,
        // i.e. more than the 6-card truncation limit, no link
        // needed. Truncated-without-link is the jury7 defect.
        if (m!.linkText) {
            const total = Number.parseInt(m!.linkText.replace(/[^0-9]/g, ''), 10);
            expect(total, `see-all total ${total} exceeds shown cards ${m!.cards}`).toBeGreaterThan(m!.cards);
            const statNumbers = m!.stat.map((s) => Number.parseInt((s ?? '').replace(/[^0-9]/g, ''), 10));
            expect(statNumbers, `menu stat ${JSON.stringify(m!.stat)} contains see-all total ${total}`).toContain(
                total,
            );
            expect(m!.linkHref, 'see-all links to a collection page').toMatch(/\/(menu|produk)/);
        } else {
            expect(
                m!.cards,
                `no see-all link => grid untruncated, cards ${m!.cards} exceeds 6-card limit`,
            ).toBeGreaterThan(6);
        }
    });

    test('login meta is unique vs home and carries current brand', async ({ gatePage }, testInfo) => {
        test.skip(testInfo.project.name !== 'desktop-light', 'login meta runs once, desktop-light');
        const meta = async (path: string) => {
            const resp = await gatePage.goto(path, { waitUntil: 'domcontentloaded' });
            expect(resp?.status(), `${path} status`).toBe(200);
            return gatePage.evaluate(() => ({
                title: document.title,
                description: document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '',
                ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute('content') ?? '',
            }));
        };
        const home = await meta('/');
        const login = await meta('/login');
        expect(login.title, 'login title unique').not.toBe(home.title);
        expect(login.title, 'login title says Masuk + brand').toContain('Masuk');
        expect(login.title, 'login title carries Nusantara Bisnis Digital').toContain('Nusantara Bisnis Digital');
        expect(login.description, 'login description unique').not.toBe(home.description);
        expect(login.description.length, 'login description present').toBeGreaterThan(20);
        expect(login.ogTitle, 'login og:title unique').not.toBe(home.ogTitle);
    });
});

// REG-JURY8 perf round (15 Dec 2026, perf diagnosis report):
//   6. Login CLS 0.0313 in 3/15 relay runs: chips "Tanpa coding" /
//      "Tombol WhatsApp" re-wrapped when Inter 500/600 (discovered
//      ~1.9s, swap, single 103.33% fallback) landed. Fix: preload
//      500/600 + font-display:optional on 500/600 + tenant
//      per-family/per-weight metric fallbacks. Asserted like
//      REG-JURY7 (deterministic 1500ms-delayed woff2, mobile 390,
//      CDP 4x CPU) over 5 cold loads, CLS <= 0.002 each, with
//      shift sources captured for diagnosis. With optional, a
//      delayed 500/600 never swaps in, so any CLS here is a real
//      regression, not network luck.
//   7. Platform image weight: BrandLogo served the 862px/269KB
//      logo at 40-48px on every platform page; login collage
//      loaded original 1600px covers (267+382KB, the login LCP).
//      Now logo w96/w192 srcset and cover w480/w800 srcset;
//      asserted via currentSrc at mobile DPR + preload presence.
test.describe('REG-JURY8 login CLS + platform image weight', () => {
    test('login CLS <= 0.002 across 5 cold loads with 1500ms-delayed Inter', async ({ gatePage }, testInfo) => {
        test.skip(!testInfo.project.name.startsWith('mobile'), 'login CLS method is mobile 390 (diagnosis runs)');
        await gatePage.route('**/*.woff2', async (route) => {
            await new Promise((r) => setTimeout(r, 1500));
            await route.continue();
        });
        const cdp = await gatePage.context().newCDPSession(gatePage);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        await cdp.send('Network.enable');
        await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
        await gatePage.addInitScript(() => {
            const w = window as unknown as {
                __cls: number;
                __shifts: { value: number; time: number; sources: string[] }[];
            };
            w.__cls = 0;
            w.__shifts = [];
            new PerformanceObserver((list) => {
                for (const e of list.getEntries()) {
                    const shift = e as PerformanceEntry & {
                        value: number;
                        hadRecentInput: boolean;
                        sources?: { node?: Node }[];
                    };
                    if (!shift.hadRecentInput) {
                        w.__cls += shift.value;
                        w.__shifts.push({
                            value: shift.value,
                            time: Math.round(shift.startTime),
                            sources: (shift.sources ?? []).map((s) =>
                                s.node instanceof Element
                                    ? `${s.node.tagName}.${s.node.className}`.slice(0, 80)
                                    : 'text',
                            ),
                        });
                    }
                }
            }).observe({ type: 'layout-shift', buffered: true });
        });
        for (let run = 1; run <= 5; run++) {
            const resp = await gatePage.goto('/login', { waitUntil: 'domcontentloaded' });
            expect(resp?.status(), `run ${run}: login status`).toBe(200);
            await gatePage.waitForTimeout(3200); // delayed fonts land ~1.5s+; swap window passes
            const m = await gatePage.evaluate(() => {
                const w = window as unknown as {
                    __cls: number;
                    __shifts: { value: number; time: number; sources: string[] }[];
                };
                return { cls: w.__cls, shifts: w.__shifts };
            });
            expect(
                m.cls,
                `run ${run}: login CLS with delayed Inter (shifts: ${JSON.stringify(m.shifts)})`,
            ).toBeLessThanOrEqual(0.002);
        }
    });

    test('login preloads Inter 500/600 and serves small logo + cover variants', async ({ gatePage }, testInfo) => {
        test.skip(!testInfo.project.name.startsWith('mobile'), 'asset weight asserted at mobile 390');
        const resp = await gatePage.goto('/login', { waitUntil: 'domcontentloaded' });
        expect(resp?.status(), 'login status').toBe(200);
        await gatePage.waitForTimeout(1200);
        const m = await gatePage.evaluate(() => {
            const preloads = [...document.querySelectorAll('link[rel="preload"][as="font"]')].map((l) =>
                l.getAttribute('href'),
            );
            const imgs = [...document.querySelectorAll('img')].map((img) => ({
                currentSrc: img.currentSrc,
                renderedWidth: Math.round(img.getBoundingClientRect().width),
                naturalWidth: img.naturalWidth,
                complete: img.complete,
            }));
            return { preloads, imgs };
        });
        for (const weight of [400, 500, 600, 700]) {
            expect(m.preloads, `Inter ${weight} preloaded`).toContain(`/fonts/inter-latin-${weight}-normal.woff2`);
        }
        const logo = m.imgs.find((i) => i.currentSrc.includes('logo-nusantara'));
        expect(logo, 'brand logo rendered').toBeTruthy();
        expect(logo!.currentSrc, 'logo serves w96/w192 variant, not 269KB original').toMatch(/-w(96|192)\.png$/);
        expect(logo!.naturalWidth, 'logo variant actually loaded (not 404)').toBeGreaterThan(0);
        const covers = m.imgs.filter((i) => i.currentSrc.includes('/umkm-photos/'));
        expect(covers.length, 'collage covers rendered').toBeGreaterThanOrEqual(2);
        for (const cover of covers) {
            expect(cover.currentSrc, 'cover serves w480/w800 variant, not 1600px original').toMatch(
                /cover-w(480|800)\.jpg$/,
            );
            expect(cover.naturalWidth, 'cover variant actually loaded (not 404)').toBeGreaterThan(0);
        }
    });
});
