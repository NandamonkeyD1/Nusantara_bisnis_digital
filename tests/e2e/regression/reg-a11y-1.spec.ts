import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';

import { test, expect, PAGES, gotoGate, SA_STATE, widthClassOf } from '../helpers';

// REG-A11Y-1 — Accessibility + interaction evidence gate (11 Dec 2026).
//
// Asserts the quality-bar Accessibility row on the audited surfaces
// (home, /harga, /login, tenant site in all three templates):
//   - axe-core: zero violations. Critical/serious is the hard bar;
//     moderate/minor must also be zero unless a rule is listed in
//     JUSTIFIED below with recorded evidence (never silently dropped).
//   - keyboard: skip link first + functional, every mid-page control
//     reachable by Tab alone on a fresh load (F1 regression: the
//     scroll-reveal pre-state must never hide controls from Tab),
//     visible focus on every stop of the walk, slider arrow operation,
//     mobile-menu aria-expanded + Escape, tenant form error wiring.
//   - hover: primary interactive targets change computed style on
//     hover (no dead hovers).
//
// Tenant Minimalist/Creative are covered through the SA preview
// template override (?preview=1&template=...), which renders the
// warung tenant in another template without mutating production data.

const LANDING = PAGES[0];
const HARGA = PAGES[1];
const LOGIN = PAGES[2];
const TENANT = PAGES[7];

/**
 * Explicitly justified axe exceptions. Format: rule id + page names +
 * evidence. Empty means: every violation fails the gate. Add an entry
 * only with element-level evidence recorded here (see README rules).
 */
const JUSTIFIED: { rule: string; pages: string[]; evidence: string }[] = [];

async function settleForAxe(page: Page): Promise<void> {
    // Scroll through so reveal-gated content is in its settled state
    // (axe skips hidden subtrees; a pre-reveal run would under-report),
    // then return to top.
    await page.evaluate(async () => {
        const step = Math.max(300, window.innerHeight * 0.8);
        for (let y = 0; y < document.body.scrollHeight; y += step) {
            window.scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 60));
        }
        window.scrollTo(0, document.body.scrollHeight);
    });
    await page.waitForTimeout(500);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
}

async function assertAxeClean(page: Page, pageName: string, testInfo: TestInfo): Promise<void> {
    await settleForAxe(page);
    const results = await new AxeBuilder({ page }).analyze();
    await testInfo.attach(`axe-${pageName}.json`, {
        body: JSON.stringify(results, null, 2),
        contentType: 'application/json',
    });
    const unjustified = results.violations.filter(
        (v) => !JUSTIFIED.some((j) => j.rule === v.id && j.pages.includes(pageName)),
    );
    const summary = unjustified.map(
        (v) => `${v.id} (${v.impact ?? 'n/a'}) x${v.nodes.length} — first: ${v.nodes[0]?.target.join(' ') ?? ''}`,
    );
    expect(summary, `axe violations on ${pageName} (zero tolerated; justify in JUSTIFIED with evidence)`).toEqual([]);
}

test.describe('REG-A11Y-1 axe', () => {
    for (const p of [LANDING, HARGA, LOGIN, TENANT]) {
        test(`axe clean: ${p.name}`, async ({ gatePage }, testInfo) => {
            await gotoGate(gatePage, p);
            await assertAxeClean(gatePage, p.name, testInfo);
        });
    }
});

test.describe('REG-A11Y-1 axe tenant templates (SA preview override)', () => {
    test.use({ storageState: SA_STATE });

    for (const slug of ['minimalist', 'creative'] as const) {
        test(`axe clean: tenant-${slug}`, async ({ gatePage }, testInfo) => {
            const resp = await gatePage.goto(`/s/warung-makan-bu-siti?preview=1&template=${slug}`, {
                waitUntil: 'domcontentloaded',
            });
            expect(resp?.status(), 'preview override status').toBe(200);
            // Prove the override actually rendered the other template —
            // otherwise this test would silently re-audit Corporate.
            await expect(gatePage.locator(`body.tpl-${slug}`)).toHaveCount(1);
            await assertAxeClean(gatePage, `tenant-${slug}`, testInfo);
        });
    }
});

interface FocusStop {
    descriptor: string;
    focusVisible: boolean;
}

async function tabWalk(page: Page, maxStops = 110): Promise<FocusStop[]> {
    const stops: FocusStop[] = [];
    for (let i = 0; i < maxStops; i++) {
        await page.keyboard.press('Tab');
        const stop = await page.evaluate(() => {
            const el = document.activeElement as HTMLElement | null;
            if (!el || el === document.body) return null;
            // Cycle detection by element identity, not descriptor
            // strings: duplicate names (footer repeats header links)
            // must not end the walk early.
            const w = window as unknown as { __tabWalkSeen?: WeakSet<Element> };
            w.__tabWalkSeen ??= new WeakSet();
            if (w.__tabWalkSeen.has(el)) return { cycle: true } as const;
            w.__tabWalkSeen.add(el);
            const testid = el.getAttribute('data-testid');
            const name =
                el.getAttribute('aria-label') ??
                (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
            // Focus indicator may live on the element itself or on its
            // visual proxy (Astryx segmented/checkbox inputs are
            // visually hidden; the ring paints on the label/item).
            const candidates: Element[] = [el];
            let up: Element | null = el.parentElement;
            for (let depth = 0; up && depth < 3; depth++, up = up.parentElement) candidates.push(up);
            const label = el.closest('label');
            if (label) candidates.push(label);
            const paint = () =>
                candidates.map((candidate) => {
                    const cs = getComputedStyle(candidate);
                    return `${cs.outlineStyle}|${cs.outlineWidth}|${cs.outlineColor}|${cs.boxShadow}`;
                });
            // Delta, not mere presence: a resting shadow must not
            // pass as a focus indicator. Compare focused paint with
            // blurred paint, then restore focus so Tab order holds.
            const focusedPaint = paint();
            el.blur();
            const blurredPaint = paint();
            el.focus({ preventScroll: true });
            const focusVisible = focusedPaint.some((value, index) => value !== blurredPaint[index]);
            return {
                descriptor: testid ?? `${el.tagName.toLowerCase()}:${el.getAttribute('role') ?? ''}:${name}`,
                focusVisible,
            };
        });
        if (!stop) break; // wrapped to browser chrome / body
        if ('cycle' in stop) break; // full cycle closed
        stops.push(stop);
    }
    return stops;
}

test.describe('REG-A11Y-1 keyboard', () => {
    test.use({ reducedMotion: 'no-preference' });

    test.beforeEach(async ({}, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'keyboard behavior is scheme-independent; covered in light');
    });

    test('skip link is the first Tab stop and moves focus to main', async ({ gatePage }) => {
        await gotoGate(gatePage, LANDING);
        await gatePage.keyboard.press('Tab');
        const first = gatePage.locator(':focus');
        await expect(first).toHaveText(/Lewati ke konten/);
        await gatePage.keyboard.press('Enter');
        await expect
            .poll(async () => gatePage.evaluate(() => document.activeElement?.id ?? ''))
            .toBe('konten');
    });

    test('fresh-load Tab walk reaches mid-page controls with visible focus (F1)', async ({ gatePage }) => {
        await gotoGate(gatePage, LANDING);
        // No scrolling before the walk: the F1 defect hid 22/43 controls
        // behind a visibility:hidden reveal pre-state.
        const stops = await tabWalk(gatePage);
        const descriptors = stops.map((s) => s.descriptor);
        expect(descriptors, 'slider handle reachable by Tab alone').toContain('before-after-handle');
        expect(
            descriptors.some((d) => d.includes('Mulai dengan Template Ini')),
            'accordion CTA reachable by Tab alone',
        ).toBe(true);
        expect(
            descriptors.some((d) => d.startsWith('hero-template-chip')),
            'template chips reachable by Tab alone',
        ).toBe(true);
        const invisible = stops.filter((s) => !s.focusVisible).map((s) => s.descriptor);
        expect(invisible, 'every Tab stop shows a focus indicator (outline or ring shadow)').toEqual([]);
    });

    test('slider keyboard operation + valuetext', async ({ gatePage }) => {
        await gotoGate(gatePage, LANDING);
        const slider = gatePage.getByTestId('before-after-handle');
        await slider.scrollIntoViewIfNeeded();
        await slider.focus();
        await expect(slider).toHaveAttribute('aria-valuetext', /persen/);
        // Wait for the entrance/park tween to settle: two equal reads
        // 300ms apart, so ArrowRight is measured against a still value.
        await expect
            .poll(
                async () => {
                    const first = await slider.getAttribute('aria-valuenow');
                    await gatePage.waitForTimeout(300);
                    const second = await slider.getAttribute('aria-valuenow');
                    return first === second ? first : null;
                },
                { timeout: 10_000 },
            )
            .not.toBeNull();
        const before = Number(await slider.getAttribute('aria-valuenow'));
        await gatePage.keyboard.press('ArrowRight');
        await expect
            .poll(async () => Number(await slider.getAttribute('aria-valuenow')))
            .toBeGreaterThan(before);
        await gatePage.keyboard.press('End');
        await expect.poll(async () => slider.getAttribute('aria-valuenow')).toBe('96');
        await gatePage.keyboard.press('Home');
        await expect.poll(async () => slider.getAttribute('aria-valuenow')).toBe('4');
    });

    test('accordion inactive button shows an inset focus ring', async ({ gatePage }) => {
        await gotoGate(gatePage, LANDING);
        // Inactive panels are buttons named by their visible text
        // (template name + tier chip); the active panel has no button.
        const inactive = gatePage.locator('[data-testid^="accordion-panel-"] > button').first();
        await inactive.scrollIntoViewIfNeeded();
        await inactive.focus();
        const shadow = await inactive.evaluate((el) => getComputedStyle(el).boxShadow);
        expect(shadow, 'inactive accordion button focus ring paints').not.toBe('none');
        expect(shadow, 'focus ring is inset so overflow-hidden cannot clip it').toContain('inset');
    });

    test('mobile menu aria-expanded + Escape closes and returns focus', async ({ gatePage }, testInfo) => {
        test.skip(widthClassOf(testInfo.project.name) !== 'mobile', 'mobile menu exists on mobile widths');
        await gotoGate(gatePage, LANDING);
        const toggle = gatePage.getByRole('button', { name: /menu navigasi/i });
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(gatePage.locator('#menu-mobile')).toBeVisible();
        await gatePage.keyboard.press('Escape');
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(gatePage.locator('#menu-mobile')).toHaveCount(0);
        await expect(toggle).toBeFocused();
    });

    test('login: invalid submit flags the field and focuses it', async ({ gatePage }) => {
        await gotoGate(gatePage, LOGIN);
        const email = gatePage.locator('input[type="email"]').first();
        await email.fill(`gate-a11y-${Date.now()}@example.invalid`);
        await gatePage.locator('input[type="password"]').first().fill('salah-sengaja');
        await gatePage.locator('button[type="submit"]').first().click();
        await expect(email).toHaveAttribute('aria-invalid', 'true', { timeout: 15_000 });
        await expect(email).toBeFocused();
    });

    test('tenant: skip link, nav toggle state, form error wiring, map placeholder', async ({ gatePage }, testInfo) => {
        await gotoGate(gatePage, TENANT);

        // Skip link first.
        await gatePage.keyboard.press('Tab');
        await expect(gatePage.locator(':focus')).toHaveText(/Lewati ke konten/);

        // Mobile nav toggle exposes state; Escape closes.
        if (widthClassOf(testInfo.project.name) === 'mobile') {
            const toggle = gatePage.locator('.nav-toggle');
            await expect(toggle).toHaveAttribute('aria-expanded', 'false');
            await expect(toggle).toHaveAttribute('aria-controls', 'nav-utama');
            await toggle.click();
            await expect(toggle).toHaveAttribute('aria-expanded', 'true');
            await gatePage.keyboard.press('Escape');
            await expect(toggle).toHaveAttribute('aria-expanded', 'false');
            await expect(toggle).toBeFocused();
        }

        // Focus indicator on tenant primary CTA (designed :focus-visible).
        const cta = gatePage.locator('.hero .btn-primary').first();
        await cta.focus();
        const outline = await cta.evaluate((el) => {
            const cs = getComputedStyle(el);
            return `${cs.outlineStyle}/${cs.outlineWidth}`;
        });
        expect(outline, 'tenant CTA focus outline').toBe('solid/2px');

        // Map: placeholder first, iframe src only after approach.
        // The fixture tenant has maps_url set, so the shell must
        // exist — a regression removing it must fail, not skip.
        const shell = gatePage.locator('[data-map-shell]');
        await expect(shell, 'map shell exists on fixture tenant').toHaveCount(1);
        const frame = shell.locator('iframe[data-src]');
        await expect(shell.locator('.map-placeholder')).toBeVisible();
        expect(await frame.getAttribute('src'), 'map iframe has no src before approach').toBeNull();
        await shell.scrollIntoViewIfNeeded();
        await expect
            .poll(async () => frame.getAttribute('src'), { timeout: 15_000, message: 'map loads near viewport' })
            .toContain('google');
        await expect(shell).toHaveClass(/loaded/, { timeout: 20_000 });

        // Contact form semantics + server-error wiring. 'a@b' passes the
        // browser's email check but fails the server's (needs a dot), so
        // the 422 re-render is exercised without creating a message.
        const name = gatePage.locator('#cf-name');
        await expect(name).toHaveAttribute('autocomplete', 'name');
        await expect(gatePage.locator('#cf-phone')).toHaveAttribute('type', 'tel');
        await name.fill('Penguji Gate');
        await gatePage.locator('#cf-email').fill('a@b');
        await gatePage.locator('#cf-message').fill('Halo, ini pengujian otomatis.');
        await gatePage.locator('form.contact button[type="submit"]').click();
        const email = gatePage.locator('#cf-email');
        await expect(email).toHaveAttribute('aria-invalid', 'true', { timeout: 15_000 });
        await expect(email).toHaveAttribute('aria-describedby', 'cf-error');
        await expect(email).toBeFocused();
    });
});

test.describe('REG-A11Y-1 screen-reader announcements (jury6)', () => {
    test.use({ reducedMotion: 'no-preference' });

    test.beforeEach(async ({}, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'announcements are scheme-independent; covered in light');
    });

    test('manual chip selection announces the template; auto-cycle stays silent', async ({ gatePage }) => {
        await gotoGate(gatePage, LANDING);
        const liveTexts = () =>
            gatePage.evaluate(() =>
                [...document.querySelectorAll('[aria-live="polite"]')].map((e) => e.textContent?.trim() ?? ''),
            );
        // Auto-cycle must never write to a live region: an SR user
        // reading elsewhere would be interrupted every 5.5s.
        await gatePage.waitForTimeout(6000);
        expect(
            (await liveTexts()).some((t) => /ditampilkan/.test(t)),
            'no template announcement from auto-cycle',
        ).toBe(false);
        // Focus pauses the cycle (HeroShowcase gates on focus-within),
        // so the inactive chip cannot flip under the activation.
        const stage = gatePage.getByTestId('hero-stage');
        const beforeSlug = await stage.getAttribute('data-active-template');
        const chip = gatePage.locator('[data-testid^="hero-template-chip-"][aria-pressed="false"]').first();
        const chipId = await chip.getAttribute('data-testid');
        await chip.focus();
        await gatePage.keyboard.press('Enter');
        await expect
            .poll(async () => (await liveTexts()).some((t) => /Pratinjau template .* ditampilkan/.test(t)), {
                timeout: 5000,
                message: 'manual chip selection announced',
            })
            .toBe(true);
        await expect(gatePage.getByTestId(chipId ?? '')).toHaveAttribute('aria-pressed', 'true');
        // Chip testids are index-based; tie the announcement to the
        // stage instead: the announced name must be the template the
        // stage now shows (and different from before activation).
        const announced = (await liveTexts()).find((t) => /Pratinjau template .* ditampilkan/.test(t)) ?? '';
        const announcedName = announced.match(/Pratinjau template (.+) ditampilkan/)?.[1] ?? '';
        expect(announcedName, 'announcement names a template').not.toBe('');
        await expect(stage).not.toHaveAttribute('data-active-template', beforeSlug ?? '');
        await expect(stage).toContainText(`template ${announcedName}`);
    });

    test('accordion exposes expanded state and announces keyboard activation', async ({ gatePage }) => {
        await gotoGate(gatePage, LANDING);
        const inactive = gatePage.locator('[data-testid^="accordion-panel-"][data-active="false"] > button').first();
        await inactive.scrollIntoViewIfNeeded();
        await expect(inactive).toHaveAttribute('aria-expanded', 'false');
        const controls = await inactive.getAttribute('aria-controls');
        expect(controls, 'aria-controls points at the panel group').toBeTruthy();
        await expect(gatePage.locator(`#${controls}`)).toHaveCount(1);
        await inactive.focus();
        await gatePage.keyboard.press('Enter');
        await expect
            .poll(
                async () =>
                    gatePage.evaluate(() =>
                        [...document.querySelectorAll('[aria-live="polite"]')].some((e) =>
                            /Template .* ditampilkan/.test(e.textContent ?? ''),
                        ),
                    ),
                { timeout: 5000, message: 'accordion activation announced' },
            )
            .toBe(true);
        // Keyboard activation moves focus to the active panel CTA
        // (assert on the focused element itself: inactive panels may
        // also carry CTA links in the DOM).
        await expect(gatePage.locator(':focus')).toContainText('Mulai dengan Template Ini');
        await expect(gatePage.locator(':focus')).toBeVisible();
    });

    test('exploded layer labels are in the accessibility tree before any scroll', async ({ gatePage }) => {
        await gotoGate(gatePage, LANDING);
        // Labels are this section's only SR content (mock layers are
        // aria-hidden). GSAP must use opacity, never autoAlpha:
        // visibility:hidden would remove them from the tree except
        // mid-scrub. Assert via the AX tree (ariaSnapshot), not DOM.
        const snapshot = await gatePage.locator('body').ariaSnapshot();
        expect(snapshot, 'exploded label reachable by AT without scrolling').toContain('Header & Menu');
        expect(snapshot, 'exploded label reachable by AT without scrolling').toContain('Tombol WhatsApp');
        expect(snapshot, 'mock chrome text stays out of the tree').not.toContain('perusahaananda.id');
    });

    test('content-visibility releases so below-fold controls enter the tree', async ({ gatePage }) => {
        await gotoGate(gatePage, LANDING);
        // .bnd-cv sections start layout-skipped for LCP; PublicLayout
        // releases them at idle (or first Tab) so SR heading/link
        // navigation sees the full page.
        await expect
            .poll(async () => gatePage.evaluate(() => document.querySelectorAll('.bnd-cv').length), {
                timeout: 8000,
                message: 'CV sections released after idle',
            })
            .toBe(0);
        const snapshot = await gatePage.locator('body').ariaSnapshot();
        expect(snapshot, 'slider present in AX tree after CV release').toContain('Geser pembagi');
    });

    test('keyboard works on fresh load before idle GSAP arrives', async ({ gatePage }) => {
        await gotoGate(gatePage, LANDING);
        // GSAP/ScrollTrigger load at idle after `load` (jury6 perf):
        // chip, slider, and accordion keyboard paths are React-driven
        // and must not wait for them. Walk real Tab stops from the
        // top until a template chip is focused, then activate it.
        let chipFocused = false;
        for (let i = 0; i < 40 && !chipFocused; i++) {
            await gatePage.keyboard.press('Tab');
            chipFocused = await gatePage.evaluate(() =>
                (document.activeElement?.getAttribute('data-testid') ?? '').startsWith('hero-template-chip-'),
            );
        }
        expect(chipFocused, 'template chip reachable by Tab alone on fresh load').toBe(true);
        await gatePage.keyboard.press('Enter');
        await expect
            .poll(
                async () =>
                    gatePage.evaluate(() =>
                        [...document.querySelectorAll('[aria-live="polite"]')].some((e) =>
                            /Pratinjau template .* ditampilkan/.test(e.textContent ?? ''),
                        ),
                    ),
                { timeout: 5000, message: 'chip activation announced without GSAP' },
            )
            .toBe(true);
        // Slider arrows: focus the handle and move it; the value and
        // its valuetext must follow without GSAP. Wait for the intro
        // tween (when GSAP has arrived) to settle first: reading
        // mid-intro races the tween, which owns the value until it
        // lands.
        const slider = gatePage.getByRole('slider', { name: /Geser pembagi/ });
        await slider.scrollIntoViewIfNeeded();
        await slider.focus();
        await expect
            .poll(
                async () => {
                    const a = await slider.getAttribute('aria-valuenow');
                    await gatePage.waitForTimeout(300);
                    const b = await slider.getAttribute('aria-valuenow');
                    return a === b;
                },
                { timeout: 5000, message: 'slider intro settled' },
            )
            .toBe(true);
        const before = Number(await slider.getAttribute('aria-valuenow'));
        await gatePage.keyboard.press('ArrowRight');
        await expect
            .poll(async () => Number(await slider.getAttribute('aria-valuenow')), {
                timeout: 3000,
                message: 'slider ArrowRight moves value',
            })
            .toBeGreaterThan(before);
        await expect(slider).toHaveAttribute('aria-valuetext', /persen/);
    });
});

test.describe('REG-A11Y-1 reduced motion (jury6)', () => {
    test.use({ reducedMotion: 'reduce' });

    test.beforeEach(async ({}, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'motion behavior is scheme-independent; covered in light');
    });

    test('every animation path is static or instant under reduced motion', async ({ gatePage }) => {
        await gotoGate(gatePage, LANDING);
        const stageTemplate = () =>
            gatePage.evaluate(() => document.querySelector('[data-testid="hero-stage"]')?.getAttribute('data-active-template'));
        const before = await stageTemplate();
        await gatePage.waitForTimeout(6500);
        expect(await stageTemplate(), 'hero auto-cycle stopped').toBe(before);

        const motion = await gatePage.evaluate(() => {
            const band = document.querySelector('.bnd-hero-band');
            const chip = document.querySelector('[data-testid^="hero-template-chip-"]');
            const cta = document.querySelector('.bnd-cta');
            const price = document.querySelector('.bnd-price-pop');
            const faq = document.querySelector('.bnd-faq summary');
            const layer = document.querySelector('[data-testid^="exploded-layer-"]');
            return {
                bandAnimation: band ? getComputedStyle(band).animationName : null,
                chipTransition: chip ? getComputedStyle(chip).transitionProperty : null,
                ctaTransition: cta ? getComputedStyle(cta).transitionProperty : null,
                priceAnimation: price ? getComputedStyle(price).animationName : 'absent',
                faqTransition: faq ? getComputedStyle(faq).transitionProperty : null,
                layerTransform: layer ? getComputedStyle(layer).transform : null,
                scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
            };
        });
        expect(motion.bandAnimation, 'hero drift off').toBe('none');
        expect(motion.chipTransition, 'chip present').not.toBeNull();
        expect(motion.chipTransition, 'chip transform transition removed').not.toContain('transform');
        expect(motion.ctaTransition, 'CTA present').not.toBeNull();
        expect(motion.ctaTransition, 'CTA transform transition removed').not.toContain('transform');
        expect(['none', 'absent'], 'price pop animation off').toContain(motion.priceAnimation);
        expect(['none', 'all'], 'FAQ transition off').toContain(motion.faqTransition);
        expect(['none', 'matrix(1, 0, 0, 1, 0, 0)'], 'exploded layers static').toContain(motion.layerTransform);
        expect(motion.scrollBehavior, 'smooth scroll off').toBe('auto');

        // Hover lift disabled (Tailwind transition utilities included).
        const card = gatePage.locator('#fitur .group').first();
        await card.scrollIntoViewIfNeeded();
        await card.hover();
        await gatePage.waitForTimeout(350);
        expect(await card.evaluate((el) => getComputedStyle(el).transform), 'feature card hover lift off').toBe('none');

        // Accordion switch is instant: flexGrow reaches its target
        // with no tween intermediates.
        const inactive = gatePage.locator('[data-testid^="accordion-panel-"][data-active="false"] > button').first();
        await inactive.scrollIntoViewIfNeeded();
        await inactive.click();
        const grows: string[] = [];
        for (let i = 0; i < 6; i++) {
            grows.push(
                await gatePage.evaluate(() =>
                    [...document.querySelectorAll('[data-testid^="accordion-panel-"]')]
                        .map((p) => getComputedStyle(p).flexGrow)
                        .join('/'),
                ),
            );
            await gatePage.waitForTimeout(90);
        }
        expect(new Set(grows.slice(1)).size, `accordion settles instantly (${grows.join(' | ')})`).toBe(1);
    });

    test('tenant Corporate WA float is static and reveal visible under reduced motion', async ({ gatePage }) => {
        await gotoGate(gatePage, TENANT);
        const motion = await gatePage.evaluate(() => {
            const wa = document.querySelector('.wa-float');
            const reveal = document.querySelector('.reveal');
            return {
                waAnimation: wa ? getComputedStyle(wa).animationName : null,
                revealOpacity: reveal ? getComputedStyle(reveal).opacity : null,
            };
        });
        expect(motion.waAnimation, 'WA float pop/pulse off').toBe('none');
        expect(['1', null], 'reveal content visible without scroll trigger').toContain(motion.revealOpacity);
    });
});

test.describe('REG-A11Y-1 reduced motion tenant Creative (jury6, SA preview)', () => {
    test.use({ reducedMotion: 'reduce', storageState: SA_STATE });

    test.beforeEach(async ({}, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'motion behavior is scheme-independent; covered in light');
    });

    test('marquee and WA float are static under reduced motion', async ({ gatePage }) => {
        const resp = await gatePage.goto('/s/warung-makan-bu-siti?preview=1&template=creative', {
            waitUntil: 'domcontentloaded',
        });
        expect(resp?.status(), 'preview override status').toBe(200);
        await expect(gatePage.locator('body.tpl-creative')).toHaveCount(1);
        const motion = await gatePage.evaluate(() => {
            const track = document.querySelector('.marquee-track');
            const wa = document.querySelector('.wa-float');
            return {
                marqueeAnimation: track ? getComputedStyle(track).animationName : 'absent',
                waAnimation: wa ? getComputedStyle(wa).animationName : null,
            };
        });
        expect(['none', 'absent'], 'marquee animation off').toContain(motion.marqueeAnimation);
        expect(motion.waAnimation, 'WA float pop/pulse off').toBe('none');
    });
});

async function computed(page: Page, selector: string, prop: string): Promise<string> {
    return page.evaluate(
        ([sel, p]) => {
            const el = document.querySelector(sel);
            if (!el) throw new Error(`no element for ${sel}`);
            return getComputedStyle(el).getPropertyValue(p);
        },
        [selector, prop] as const,
    );
}

test.describe('REG-A11Y-1 hover', () => {
    test.use({ reducedMotion: 'no-preference' });

    test.beforeEach(async ({}, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'hover treatments are scheme-independent; covered in light');
    });

    test('platform primary targets respond to hover', async ({ gatePage }, testInfo) => {
        await gotoGate(gatePage, LANDING);

        // Inactive template chip: fill-flood tint changes background.
        // The flood hover rule is gated to (hover: hover) pointers;
        // touch viewports get the same flood on keyboard focus, which
        // is the reachable state there.
        const chip = gatePage.locator('[data-testid^="hero-template-chip-"][aria-pressed="false"]').first();
        await chip.scrollIntoViewIfNeeded();
        const chipSel = `[data-testid="${await chip.getAttribute('data-testid')}"]`;
        const chipBgBefore = await computed(gatePage, chipSel, 'background-color');
        if (widthClassOf(testInfo.project.name) === 'mobile') {
            await chip.focus();
        } else {
            await chip.hover();
        }
        await gatePage.waitForTimeout(300);
        expect(await computed(gatePage, chipSel, 'background-color'), 'chip hover/focus floods tint').not.toBe(
            chipBgBefore,
        );

        // Accordion CTA: bnd-cta lift + shadow (hover on fine pointers,
        // the same treatment on keyboard focus for touch viewports).
        const mobile = widthClassOf(testInfo.project.name) === 'mobile';
        const cta = gatePage.getByRole('link', { name: /Mulai dengan Template Ini/ }).first();
        await cta.scrollIntoViewIfNeeded();
        const ctaShadowBefore = await cta.evaluate((el) => getComputedStyle(el).boxShadow);
        if (mobile) {
            await cta.focus();
        } else {
            await cta.hover();
        }
        await gatePage.waitForTimeout(300);
        expect(
            await cta.evaluate((el) => getComputedStyle(el).boxShadow),
            'accordion CTA hover/focus shadow',
        ).not.toBe(ctaShadowBefore);

        // Slider handle: shadow steps up on hover; on touch viewports
        // keyboard focus scales the handle instead.
        const handle = gatePage.getByTestId('before-after-handle');
        await handle.scrollIntoViewIfNeeded();
        if (mobile) {
            const transformBefore = await handle.evaluate((el) => getComputedStyle(el).transform);
            await handle.focus();
            await gatePage.waitForTimeout(300);
            expect(
                await handle.evaluate((el) => getComputedStyle(el).transform),
                'slider handle focus scale',
            ).not.toBe(transformBefore);
        } else {
            const handleShadowBefore = await handle.evaluate((el) => getComputedStyle(el).boxShadow);
            await handle.hover();
            await gatePage.waitForTimeout(300);
            expect(
                await handle.evaluate((el) => getComputedStyle(el).boxShadow),
                'slider handle hover shadow',
            ).not.toBe(handleShadowBefore);
        }

        // FAQ trigger: background responds to hover; touch viewports
        // assert a visible focus indicator instead.
        const faq = gatePage.locator('.bnd-faq summary').first();
        await faq.scrollIntoViewIfNeeded();
        if (mobile) {
            await faq.focus();
            await gatePage.waitForTimeout(300);
            const indicator = await faq.evaluate((el) => {
                const cs = getComputedStyle(el);
                return `${cs.outlineStyle}/${cs.outlineWidth}/${cs.boxShadow}`;
            });
            expect(indicator, 'FAQ trigger focus indicator').not.toMatch(/^none\/0px\/none$/);
        } else {
            const faqBgBefore = await faq.evaluate((el) => getComputedStyle(el).backgroundColor);
            await faq.hover();
            await gatePage.waitForTimeout(300);
            expect(await faq.evaluate((el) => getComputedStyle(el).backgroundColor), 'FAQ trigger hover bg').not.toBe(
                faqBgBefore,
            );
        }
    });

    test('tenant primary targets respond to hover', async ({ gatePage }) => {
        // Card hover needs a tenant with services content: production
        // warung has no cards (sections suppressed), pt-smoke-bnd is
        // the fixture tenant with services + testimonials.
        await gotoGate(gatePage, { ...TENANT, path: '/s/pt-smoke-bnd', name: 'tenant-smoke' });

        const btn = gatePage.locator('.hero .btn-primary').first();
        await btn.scrollIntoViewIfNeeded();
        await btn.hover();
        await gatePage.waitForTimeout(300);
        expect(
            await btn.evaluate((el) => getComputedStyle(el).transform),
            'tenant primary button hover lift',
        ).not.toBe('none');

        // Card hover: before/after delta after the reveal settles,
        // so a still-running reveal transition cannot false-pass.
        // Park the pointer at the corner first: scrollIntoView can
        // leave it hovering the target, pre-applying the hover state.
        const card = gatePage.locator('article.card').first();
        await card.scrollIntoViewIfNeeded();
        await gatePage.mouse.move(0, 0);
        await gatePage.waitForTimeout(900);
        const cardBefore = await card.evaluate((el) => getComputedStyle(el).transform);
        await card.hover();
        await gatePage.waitForTimeout(350);
        expect(
            await card.evaluate((el) => getComputedStyle(el).transform),
            'tenant card hover lift (specificity fix)',
        ).not.toBe(cardBefore);

        // Gallery hover on the warung tenant (pt-smoke has no gallery
        // section); absence must fail, not skip.
        await gotoGate(gatePage, TENANT);
        const galleryImg = gatePage.locator('.gallery-grid a img').first();
        await expect(galleryImg, 'gallery image exists on fixture tenant').toHaveCount(1);
        await galleryImg.scrollIntoViewIfNeeded();
        await gatePage.mouse.move(0, 0);
        await gatePage.waitForTimeout(900);
        const imgBefore = await galleryImg.evaluate((el) => getComputedStyle(el).transform);
        await galleryImg.hover();
        await gatePage.waitForTimeout(400);
        expect(
            await galleryImg.evaluate((el) => getComputedStyle(el).transform),
            'gallery image hover scale',
        ).not.toBe(imgBefore);
    });
});

// ---------------------------------------------------------------------------
// Tenant dark mode (Batch B): designed dark themes for all three
// templates. Mode resolution: stored visitor choice
// (localStorage bnd.tenant-theme:{slug}) > tenant default
// (websites.default_theme_mode) > device preference. The demo
// tenant defaults to auto, so dark projects must render dark with
// no stored choice; a stored choice must beat the emulated scheme.
// Tenant-default light/dark forcing is covered locally (the gate
// must not mutate production tenant settings).
// ---------------------------------------------------------------------------

const TENANT_THEME_KEY = 'bnd.tenant-theme:warung-makan-bu-siti';

async function gotoTenantTemplate(page: Page, slug: 'corporate' | 'minimalist' | 'creative'): Promise<void> {
    const url = slug === 'corporate' ? '/s/warung-makan-bu-siti' : `/s/warung-makan-bu-siti?preview=1&template=${slug}`;
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded' });
    expect(resp?.status(), `tenant ${slug} status`).toBe(200);
    await expect(page.locator(`body.tpl-${slug}`)).toHaveCount(1);
}

async function bodyLuminance(page: Page): Promise<number> {
    return page.evaluate(() => {
        const bg = getComputedStyle(document.body).backgroundColor;
        // Chromium serializes color-mix grounds (Minimalist dark
        // bone) as color(srgb r g b), not rgb() — parse both, or
        // the dark proof false-fails on a genuinely dark ground.
        const srgb = bg.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
        const rgb = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        const channels = srgb
            ? [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255]
            : rgb
              ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
              : null;
        if (!channels) return 1;
        const f = (v: number) => {
            const c = v / 255;
            return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * f(channels[0]) + 0.7152 * f(channels[1]) + 0.0722 * f(channels[2]);
    });
}

test.describe('REG-A11Y-1 tenant dark axe (all templates)', () => {
    test.use({ storageState: SA_STATE });

    for (const slug of ['corporate', 'minimalist', 'creative'] as const) {
        test(`axe clean dark: tenant-${slug}`, async ({ gatePage }, testInfo) => {
            test.skip(
                !testInfo.project.name.endsWith('dark'),
                'dark axe runs in dark projects; light projects cover the light states',
            );
            await gotoTenantTemplate(gatePage, slug);
            // Prove dark actually applied — otherwise this would
            // silently re-audit the light theme.
            await expect(gatePage.locator('html[data-theme="dark"]')).toHaveCount(1);
            expect(await bodyLuminance(gatePage), 'dark body ground luminance').toBeLessThan(0.05);
            await assertAxeClean(gatePage, `tenant-${slug}-dark`, testInfo);
        });
    }
});

test.describe('REG-A11Y-1 tenant theme toggle', () => {
    test('toggle is keyboard-operable, labelled, and persists', async ({ gatePage }, testInfo) => {
        await gotoTenantTemplate(gatePage, 'corporate');
        const toggle = gatePage.locator('[data-theme-toggle]');
        await expect(toggle).toBeVisible();
        await expect(toggle).toHaveAccessibleName(/Mode gelap/);

        const before = await gatePage.evaluate(() => document.documentElement.getAttribute('data-theme'));
        expect(['light', 'dark']).toContain(before);
        await expect(toggle).toHaveAttribute('aria-pressed', before === 'dark' ? 'true' : 'false');

        // Reach the toggle by Tab alone from the top of the page.
        let focused = false;
        for (let i = 0; i < 16 && !focused; i++) {
            await gatePage.keyboard.press('Tab');
            focused = await gatePage.evaluate(() => document.activeElement?.hasAttribute('data-theme-toggle') ?? false);
        }
        expect(focused, 'theme toggle reachable by Tab').toBe(true);
        const focusStyle = await toggle.evaluate((el) => {
            const cs = getComputedStyle(el);
            return { outline: cs.outlineStyle, outlineWidth: cs.outlineWidth, shadow: cs.boxShadow };
        });
        expect(
            focusStyle.outline !== 'none' || focusStyle.shadow !== 'none',
            'theme toggle shows a visible focus indicator',
        ).toBe(true);

        await gatePage.keyboard.press('Space');
        const flipped = before === 'dark' ? 'light' : 'dark';
        await expect(gatePage.locator(`html[data-theme="${flipped}"]`)).toHaveCount(1);
        await expect(toggle).toHaveAttribute('aria-pressed', flipped === 'dark' ? 'true' : 'false');
        const stored = await gatePage.evaluate((key) => localStorage.getItem(key), TENANT_THEME_KEY);
        expect(stored, 'visitor choice persisted').toBe(flipped);

        await gatePage.reload({ waitUntil: 'domcontentloaded' });
        await expect(gatePage.locator(`html[data-theme="${flipped}"]`)).toHaveCount(1);
        await expect(gatePage.locator('[data-theme-toggle]')).toHaveAttribute(
            'aria-pressed',
            flipped === 'dark' ? 'true' : 'false',
        );
        void testInfo;
    });

    test('stored visitor choice beats the device scheme', async ({ gatePage }, testInfo) => {
        const scheme = testInfo.project.name.endsWith('dark') ? 'dark' : 'light';
        const opposite = scheme === 'dark' ? 'light' : 'dark';
        await gatePage.addInitScript(
            ({ key, value }) => {
                try {
                    localStorage.setItem(key, value);
                } catch {
                    /* storage unavailable */
                }
            },
            { key: TENANT_THEME_KEY, value: opposite },
        );
        await gotoTenantTemplate(gatePage, 'corporate');
        await expect(gatePage.locator(`html[data-theme="${opposite}"]`)).toHaveCount(1);
    });

    test('theme choice is isolated per tenant slug', async ({ gatePage }, testInfo) => {
        // Tenant sites share the platform origin (/s/{slug}), so the
        // storage key must be per-slug: a choice stored for another
        // tenant must not leak into this tenant's theme, and toggling
        // here must not touch the other tenant's key.
        const scheme = testInfo.project.name.endsWith('dark') ? 'dark' : 'light';
        const opposite = scheme === 'dark' ? 'light' : 'dark';
        const OTHER_KEY = 'bnd.tenant-theme:tenant-lain';
        await gatePage.addInitScript(
            ({ key, value }) => {
                try {
                    localStorage.setItem(key, value);
                } catch {
                    /* storage unavailable */
                }
            },
            { key: OTHER_KEY, value: opposite },
        );
        await gotoTenantTemplate(gatePage, 'corporate');
        // Other tenant's stored choice ignored: this tenant follows
        // its own (unset) choice -> tenant default auto -> scheme.
        await expect(gatePage.locator(`html[data-theme="${scheme}"]`)).toHaveCount(1);
        expect(
            await gatePage.evaluate((key) => localStorage.getItem(key), TENANT_THEME_KEY),
            'no choice stored for this slug yet',
        ).toBeNull();

        await gatePage.locator('[data-theme-toggle]').click();
        await expect(gatePage.locator(`html[data-theme="${opposite}"]`)).toHaveCount(1);
        expect(
            await gatePage.evaluate((key) => localStorage.getItem(key), TENANT_THEME_KEY),
            'toggle stores under this slug key',
        ).toBe(opposite);
        expect(
            await gatePage.evaluate((key) => localStorage.getItem(key), OTHER_KEY),
            'other tenant key untouched',
        ).toBe(opposite);
    });
});
