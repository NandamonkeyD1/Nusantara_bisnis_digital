import type { Page } from '@playwright/test';

import { test, expect } from '../helpers';

// REG-JURY9 — platform JS diet budget gate (16 Dec 2026).
//
// The jury8 bundle analysis measured per-route initial JS at
// home 436.7KB / harga ~442.8KB / login 417.7KB gzip (preload
// closure + idle dynamic imports; jury transfer median home
// 447.5KB). The diet round cut, in order: Astryx Table on /harga
// -> semantic <table>, loadGsap split from ScrollTrigger, auth
// motion via WAAPI (login fetches no GSAP at all), lazy
// Toast/AlertDialog behind a queue, FAQ Collapsible -> native
// <details>. The static Astryx <Theme> wrapper spike was
// reverted (icon-registry + Dynamic Type parity unprovable).
//
// Round 2 (same day) reached the 313KB home target without
// touching the Theme wrapper: stub the runtime theme CSS
// generator (unreachable for the built novadex theme, -7.3KB
// closure), replace Astryx SegmentedControl with a plain
// radiogroup (theme toggle + period switches; drops the gesture
// recognizer + action-group chunks, -56.8KB home), alias
// intl-messageformat to a mini ICU formatter proven identical
// over the whole English catalog + id-ID overrides (-8.0KB), and
// stub the remaining runtime-theme/calendar graphs the built
// theme never reaches (defineTheme, theme-neutral icons-only,
// calendar identifier resolution; -15.6KB). Manifest closure
// (gzip-9, app+page static + idle GSAP/ScrollTrigger) went
// home 387.2 -> 299.5, harga 371.9 -> 284.2, login 338.2 ->
// 267.2; home transfer 447.5KB baseline -> 311.3KiB (-30%).
//
// Ceilings are ~4.5% above the estimated production transfer.
// Measured locally against the production build (SSR harness,
// 390px + desktop, light, reducedMotion no-preference, load +
// idle settle; re-measured 16 Dec 2026 fix-up round): gzip-9
// body sums home 300.7KiB / harga 285.3KiB / login 270.1KiB
// over 36/32/46 files. Production serves gzip level 6 (measured
// +0.15-0.19% over gzip-9 on these exact file sets) plus
// ~300B response headers per chunk, giving production
// estimates home 311.8 / harga 295.2 / login 284.0KiB — in line
// with the round-2 local transfer readings 311.3/294.7/283.5.
// (Login's number does NOT include the lazy toast chunk: a
// fresh login GET has no flash, and toast-impl is 9.8KiB gzip —
// it would show. The chunk loads on first real toast only.)
// A ceiling breach means a chunk crept back into a public
// route; fix the import, do not raise the ceiling without a
// measured stage table.
//
// Settle logic: the GSAP idle gate (lib/motion.ts waitForIdle)
// only starts the gsap/ScrollTrigger fetch at an idle moment
// after `load` (requestIdleCallback timeout 1200ms, hard cap
// 2500ms), so a single stable 500ms window can pass before
// those chunks even start downloading — a false pass. The
// settle below therefore requires (a) the expected idle chunks
// present in resource entries (home/harga), (b) a time floor of
// loadEventEnd + 2000ms (rIC timeout + download margin; this
// is also the equivalent wait before asserting GSAP absence
// on login), and (c) transfer stability across a >=600ms
// window. Forbidden-chunk patterns are anchored basename
// matches (rolldown names split chunks after their module:
// Table-*.js, gsap-*.js, ... verified in the current build);
// a removed module merged into a shared chunk would evade the
// name check, which is what the ceiling backstops. StarIcon is
// deliberately NOT forbidden on home: the StarIcon-*.js chunk
// there is the tiny heroicons star (ExplodedView rating), not
// the Astryx Collapsible icon removed in the diet.
//
// reducedMotion is forced to no-preference here: the gate's
// default reduce emulation stops every GSAP caller before it
// loads, which would hide the idle GSAP/ScrollTrigger transfer
// real visitors pay.

const GESTURE_CHUNKS = [
    /^useGestureRecognizer-/,
    /^PanGestureRecognizer-/,
    /^TapGestureRecognizer-/,
    /^actionGroupTracker-/,
    /^SegmentedControl-/,
];

const BUDGETS = [
    {
        path: '/',
        name: 'home',
        ceilingKiB: 326,
        // Idle GSAP + ScrollTrigger (useEntrance/useScrollReveal).
        expectIdle: [/^gsap-/, /^ScrollTrigger-/],
        // FAQ Collapsible + SegmentedControl gesture graph: removed
        // in the diet, must never return to home.
        forbidden: [/^Collapsible-/, /^animatedLayout-/, ...GESTURE_CHUNKS],
    },
    {
        path: '/harga',
        name: 'harga',
        ceilingKiB: 309,
        expectIdle: [/^gsap-/, /^ScrollTrigger-/],
        // Astryx Table (+ its dropdown-item renderer) and the
        // SegmentedControl gesture graph: removed, never return.
        forbidden: [/^Table-/, /^renderDropdownItems-/, ...GESTURE_CHUNKS],
    },
    {
        path: '/login',
        name: 'login',
        ceilingKiB: 297,
        // Auth motion is WAAPI-only; no idle chunks expected.
        expectIdle: [] as RegExp[],
        // GSAP/ScrollTrigger, the lazy confirm dialog, and the
        // SegmentedControl gesture graph must never load on login.
        forbidden: [/^gsap-/, /^ScrollTrigger-/, /^confirm-dialog-/, ...GESTURE_CHUNKS],
    },
] as const;

type JsTransfer = { totalKiB: number; files: string[]; loadEventEnd: number; now: number };

async function jsTransferKiB(page: Page): Promise<JsTransfer> {
    return page.evaluate(() => {
        const js = performance
            .getEntriesByType('resource')
            .filter((r): r is PerformanceResourceTiming => /\.js(\?|$)/.test(r.name));
        const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
        return {
            totalKiB: js.reduce((sum, r) => sum + r.transferSize, 0) / 1024,
            files: js.map((r) => (r.name.split('/').pop() ?? r.name).split('?')[0] as string),
            loadEventEnd: nav?.loadEventEnd ?? 0,
            now: performance.now(),
        };
    });
}

/**
 * Wait until idle chunks are in and transfer is stable.
 *
 * A plain stability window false-passes: the GSAP idle gate
 * (lib/motion.ts) starts fetching gsap/ScrollTrigger up to
 * loadEventEnd + 1200ms (rIC timeout; 2500ms hard cap from
 * first call), so the total can look settled before they
 * arrive. Require the expected idle chunks present, a floor
 * of loadEventEnd + 2000ms, and >=600ms of stability. Routes
 * with no expected idle chunks (login) still wait out the same
 * floor + stability, so absence assertions run after the
 * equivalent window in which GSAP would have arrived.
 */
async function settleJsTransfer(page: Page, expectIdle: readonly RegExp[]): Promise<JsTransfer> {
    const deadline = Date.now() + 20_000;
    let last = await jsTransferKiB(page);
    let stableSince = Date.now();
    for (;;) {
        await page.waitForTimeout(250);
        const next = await jsTransferKiB(page);
        if (Math.abs(next.totalKiB - last.totalKiB) >= 0.5 || next.files.length !== last.files.length) {
            stableSince = Date.now();
        }
        last = next;
        const idleIn = expectIdle.every((pattern) => next.files.some((f) => pattern.test(f)));
        const pastIdleFloor = next.loadEventEnd > 0 && next.now >= next.loadEventEnd + 2000;
        if (idleIn && pastIdleFloor && Date.now() - stableSince >= 600) {
            return next;
        }
        if (Date.now() >= deadline) {
            return last;
        }
    }
}

test.describe('REG-JURY9 JS budget', () => {
    test.use({ reducedMotion: 'no-preference' });

    test.beforeEach(async ({}, testInfo) => {
        test.skip(testInfo.project.name.endsWith('dark'), 'JS transfer is scheme-independent; covered in light');
    });

    for (const budget of BUDGETS) {
        test(`REG-JURY9: ${budget.name} JS transfer <= ${budget.ceilingKiB}KiB`, async ({ gatePage }) => {
            const resp = await gatePage.goto(budget.path, { waitUntil: 'load' });
            expect(resp?.status(), `navigation to ${budget.path}`).toBe(200);
            const { totalKiB, files } = await settleJsTransfer(gatePage, budget.expectIdle);
            // Expected idle chunks must actually have arrived —
            // otherwise the ceiling was measured before the idle
            // gate fired and the pass is meaningless.
            for (const pattern of budget.expectIdle) {
                expect(
                    files.some((f) => pattern.test(f)),
                    `${budget.name} idle chunk ${pattern} never arrived; files: ${files.join(', ')}`,
                ).toBe(true);
            }
            expect(
                totalKiB,
                `${budget.name} JS transfer ${totalKiB.toFixed(1)}KiB over ${files.length} files: ${files.join(', ')}`,
            ).toBeLessThanOrEqual(budget.ceilingKiB);
            // Removed chunks must never creep back, whatever the
            // total says (checked after the full settle window,
            // so idle-loaded offenders are caught too).
            for (const pattern of budget.forbidden) {
                expect(
                    files.filter((f) => pattern.test(f)),
                    `${budget.name} must not fetch ${pattern} chunks`,
                ).toEqual([]);
            }
        });
    }

    test('REG-JURY9: home keyboard spot-checks (chips, slider, accordion, FAQ)', async ({ gatePage }) => {
        await gatePage.goto('/', { waitUntil: 'domcontentloaded' });
        await expect(gatePage.locator('h1:visible').first()).toBeVisible();

        // Template chips: Enter on an unpressed chip selects it.
        const unpressed = gatePage.locator('[data-testid^="hero-template-chip-"][aria-pressed="false"]').first();
        const chipId = await unpressed.getAttribute('data-testid');
        const chip = gatePage.getByTestId(chipId!);
        await chip.scrollIntoViewIfNeeded();
        await chip.focus();
        await gatePage.keyboard.press('Enter');
        await expect(chip).toHaveAttribute('aria-pressed', 'true');

        // Before/after slider: ArrowRight moves the value.
        const slider = gatePage.getByTestId('before-after-handle');
        await slider.scrollIntoViewIfNeeded();
        await slider.focus();
        const sliderBefore = Number(await slider.getAttribute('aria-valuenow'));
        await gatePage.keyboard.press('ArrowRight');
        await expect
            .poll(async () => Number(await slider.getAttribute('aria-valuenow')), {
                message: 'slider ArrowRight moves value',
            })
            .toBeGreaterThan(sliderBefore);

        // Template accordion: Enter on an inactive panel activates it.
        const inactive = gatePage.locator('[data-testid^="accordion-panel-"][data-active="false"]').first();
        const panelId = await inactive.getAttribute('data-testid');
        const inactivePanel = gatePage.getByTestId(panelId!);
        const inactiveButton = inactivePanel.locator('> button');
        await inactiveButton.scrollIntoViewIfNeeded();
        await inactiveButton.focus();
        await gatePage.keyboard.press('Enter');
        await expect(inactivePanel).toHaveAttribute('data-active', 'true');

        // FAQ native details: first item open by default; Enter on
        // the second summary opens it and closes the first
        // (exclusive name group, platform keyboard behavior).
        const faqItems = gatePage.locator('.bnd-faq details');
        await expect(faqItems).toHaveCount(6);
        await expect(faqItems.nth(0)).toHaveAttribute('open', '');
        const secondSummary = faqItems.nth(1).locator('summary');
        await secondSummary.scrollIntoViewIfNeeded();
        await secondSummary.focus();
        await gatePage.keyboard.press('Enter');
        await expect(faqItems.nth(1)).toHaveAttribute('open', '');
        await expect(faqItems.nth(0)).not.toHaveAttribute('open', '');
    });

    test('REG-JURY9: theme toggle + period switch radiogroup keyboard', async ({ gatePage }) => {
        await gatePage.goto('/', { waitUntil: 'domcontentloaded' });
        await expect(gatePage.locator('h1:visible').first()).toBeVisible();

        // SegmentedRadio (pengganti SegmentedControl Astryx):
        // radiogroup + radio, roving tabindex, panah memindah
        // fokus sekaligus memilih, Home/End, wrap di ujung.
        const sistem = gatePage.getByRole('radio', { name: 'Sistem' });
        await sistem.focus();
        await gatePage.keyboard.press('ArrowRight');
        await expect(gatePage.getByRole('radio', { name: 'Terang' })).toHaveAttribute('aria-checked', 'true');
        await expect(gatePage.getByRole('radio', { name: 'Terang' })).toBeFocused();
        await gatePage.keyboard.press('ArrowRight');
        await expect(gatePage.getByRole('radio', { name: 'Gelap' })).toHaveAttribute('aria-checked', 'true');
        await expect.poll(async () => gatePage.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
        await gatePage.keyboard.press('ArrowRight');
        await expect(sistem).toHaveAttribute('aria-checked', 'true');
        await gatePage.keyboard.press('End');
        await expect(gatePage.getByRole('radio', { name: 'Gelap' })).toBeFocused();
        await gatePage.keyboard.press('Home');
        await expect(sistem).toBeFocused();
        await expect(sistem).toHaveAttribute('tabindex', '0');
        await expect(gatePage.getByRole('radio', { name: 'Terang' })).toHaveAttribute('tabindex', '-1');

        const bulanan = gatePage.getByRole('radio', { name: 'Bulanan' });
        await bulanan.scrollIntoViewIfNeeded();
        await bulanan.focus();
        await gatePage.keyboard.press('ArrowRight');
        await expect(gatePage.getByRole('radio', { name: 'Tahunan' })).toHaveAttribute('aria-checked', 'true');
        await gatePage.keyboard.press('ArrowLeft');
        await expect(bulanan).toHaveAttribute('aria-checked', 'true');
    });

    test('REG-JURY9: segmented items keep 44px touch target on coarse pointers', async ({ gatePage }, testInfo) => {
        // Mobile projects emulate hasTouch + isMobile, which makes
        // (pointer: coarse) match; desktop keeps compact density.
        // SegmentedRadio replaced SegmentedControl in the diet —
        // its .bnd-segmented-item must keep the 44px coarse-pointer
        // min-height the Astryx item had (app.css media rule).
        test.skip(!testInfo.project.name.startsWith('mobile'), 'coarse pointer only emulated on mobile projects');
        for (const path of ['/', '/harga', '/login']) {
            await gatePage.goto(path, { waitUntil: 'domcontentloaded' });
            await expect(gatePage.locator('.bnd-segmented-item:visible').first()).toBeVisible();
            const { coarse, heights } = await gatePage.evaluate(() => ({
                coarse: matchMedia('(pointer: coarse)').matches,
                heights: [...document.querySelectorAll('.bnd-segmented-item')]
                    .filter((el) => (el as HTMLElement).offsetParent !== null)
                    .map((el) => el.getBoundingClientRect().height),
            }));
            expect(coarse, `${path} emulates coarse pointer`).toBe(true);
            expect(heights.length, `${path} has visible segmented items`).toBeGreaterThan(0);
            for (const height of heights) {
                expect(height, `${path} segmented item touch height`).toBeGreaterThanOrEqual(44);
            }
        }
    });

    test('REG-JURY9: harga comparison is a semantic table', async ({ gatePage }) => {
        await gatePage.goto('/harga', { waitUntil: 'domcontentloaded' });
        const table = gatePage.locator('table[aria-label^="Perbandingan"]');
        await expect(table).toHaveCount(1);
        await expect(table.locator('thead th[scope="col"]').first()).toBeVisible();
        const headerInset = await table
            .locator('thead th')
            .first()
            .evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineStart));
        expect(headerInset, 'table header-cell inline inset').toBeGreaterThanOrEqual(20);
    });
});
