import type { Page } from '@playwright/test';

import { test, expect } from '../helpers';

// REG-JURY10 — keyboard focus must land inside the viewport
// (17 Dec 2026, jury9 Accessibility 8.3 -> 8.1).
//
// Jury9 evidence: genuine Tab from the page top to below-fold
// controls (showcase accordion header, before/after slider, FAQ
// summary) left the focused element outside the viewport — the
// FAQ summary was still off-screen after a 900ms settle, so the
// focus ring existed where nobody could see it. Root cause: the
// browser's scroll-to-focus rides the global
// `scroll-behavior: smooth`; the first Tab releases
// content-visibility (PublicLayout) and ScrollTrigger.refresh()
// then changes section geometry mid-glide, the browser cancels
// the smooth scroll, and focus stops short of the viewport —
// the same derailment the anchor watchdog in app.tsx already
// corrected for hash jumps, now with a focus equivalent.
//
// reducedMotion is forced to no-preference: the gate default
// (reduce) disables smooth scrolling and would mask the defect
// entirely. Assertions run at +150ms (ring must already be
// visible — a keyboard user does not wait out a glide) and again
// after a 900ms settle (layout must not drift focus back out).
// Local proof before/after (17 Dec 2026, local build): before =
// accordion/slider/FAQ off-viewport at 900ms in most of
// desktop/mobile x light/dark, 14/29 sequential-walk stops
// off-screen; after = all targets fully in viewport by 150ms,
// walk 0 off-screen.

const TARGETS = [
    { name: 'template-chip', match: `(el.dataset.testid || '').startsWith('hero-template-chip-')` },
    { name: 'accordion', match: `el.classList.contains('bnd-accordion-btn')` },
    { name: 'slider', match: `el.getAttribute('role') === 'slider'` },
    { name: 'faq-summary', match: `el.tagName === 'SUMMARY'` },
] as const;

type FocusMeasure = {
    tag: string;
    text: string;
    focusVisible: boolean;
    ring: boolean;
    rect: { x: number; y: number; w: number; h: number };
    fullyIn: boolean;
    intersects: boolean;
};

async function measureFocus(page: Page): Promise<FocusMeasure | null> {
    return page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const vh = window.innerHeight;
        const vw = window.innerWidth;
        return {
            tag: el.tagName,
            text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50),
            focusVisible: el.matches(':focus-visible'),
            // Triple-band ring is a layered box-shadow on
            // chip/accordion/slider, a 2px outline on summary.
            ring: cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2),
            rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
            // 4px tolerance: scrollIntoView nearest can land the
            // bottom edge 1px past the fold on fractional layout.
            fullyIn: r.top >= -4 && r.bottom <= vh + 4 && r.left >= -4 && r.right <= vw + 4,
            intersects: r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw,
        };
    });
}

test.describe('REG-JURY10 focus in viewport', () => {
    test.use({ reducedMotion: 'no-preference' });

    for (const target of TARGETS) {
        test(`REG-JURY10: Tab to ${target.name} lands in viewport`, async ({ gatePage }) => {
            await gatePage.goto('/', { waitUntil: 'load' });
            await expect(gatePage.locator('h1:visible').first()).toBeVisible();
            await gatePage.waitForTimeout(600);

            let found: FocusMeasure | null = null;
            for (let tabs = 0; tabs < 250 && !found; tabs++) {
                await gatePage.keyboard.press('Tab');
                const hit = await gatePage.evaluate((src) => {
                    const el = document.activeElement;
                    return !!el && el !== document.body && new Function('el', `return (${src});`)(el);
                }, target.match);
                if (hit) found = await measureFocus(gatePage);
            }
            expect(found, `${target.name} reachable by genuine Tab from page top`).not.toBeNull();

            await gatePage.waitForTimeout(150);
            const at150 = await measureFocus(gatePage);
            expect(at150?.focusVisible, `${target.name} :focus-visible at +150ms`).toBe(true);
            expect(at150?.ring, `${target.name} focus ring rendered at +150ms`).toBe(true);
            expect(
                at150?.fullyIn,
                `${target.name} fully in viewport at +150ms, rect=${JSON.stringify(at150?.rect)}`,
            ).toBe(true);
            // fullyIn saja mengizinkan mendarat di bawah header
            // sticky (top 0-73, ring tertutup chrome): target
            // bawah lipatan harus bebas header (scroll-padding
            // 88px; lantai 80px memberi toleransi fraksional).
            expect(
                at150?.rect.y,
                `${target.name} clear of sticky header at +150ms, rect=${JSON.stringify(at150?.rect)}`,
            ).toBeGreaterThanOrEqual(80);

            await gatePage.waitForTimeout(750);
            const at900 = await measureFocus(gatePage);
            expect(
                at900?.fullyIn,
                `${target.name} still fully in viewport after 900ms settle, rect=${JSON.stringify(at900?.rect)}`,
            ).toBe(true);
        });
    }

    test('REG-JURY10: mouse click on sticky header while scrolled does not yank scroll', async ({ gatePage }) => {
        // Review jury10: header controls sit above the visible
        // zone (rect.bottom <= scroll-padding 88px), so the focus
        // supervisor misread them as off-screen and yanked the
        // page ~497px on a plain mouse click while scrolled.
        // Chrome (sticky/fixed ancestor) fully inside the
        // viewport must never be scroll-corrected.
        await gatePage.goto('/', { waitUntil: 'load' });
        await expect(gatePage.locator('h1:visible').first()).toBeVisible();
        await gatePage.waitForTimeout(600);
        await gatePage.evaluate(() => window.scrollTo({ top: 2000, behavior: 'instant' }));
        await gatePage.waitForTimeout(400);
        const before = await gatePage.evaluate(() => window.scrollY);
        expect(before).toBeGreaterThan(1500);

        // Real mouse at the control's coordinates: locator.click()
        // scrolls the element into view first, and scroll-into-view
        // on a sticky header control yanks the page itself
        // (2000 -> 1550 before pointerdown, probed 17 Dec) — that
        // measures Playwright, not the supervisor. A user's mouse
        // is already where the header is.
        const box = await gatePage.locator('header').getByRole('radio').first().boundingBox();
        expect(box, 'header theme radio has a box').not.toBeNull();
        await gatePage.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
        await gatePage.waitForTimeout(700);
        const after = await gatePage.evaluate(() => window.scrollY);
        expect(Math.abs(after - before), `scrollY ${before} -> ${after} after header click`).toBeLessThanOrEqual(4);
    });

    test('REG-JURY10: sequential Tab walk never leaves focus off-screen', async ({ gatePage }) => {
        await gatePage.goto('/', { waitUntil: 'load' });
        await expect(gatePage.locator('h1:visible').first()).toBeVisible();
        await gatePage.waitForTimeout(600);

        // Human-ish cadence: 120ms between Tabs, every stop must
        // intersect the viewport (tall stops may extend past the
        // fold, but the ring-bearing element must be on screen).
        const offenders: string[] = [];
        let summaries = 0;
        let stops = 0;
        for (let i = 0; i < 80; i++) {
            await gatePage.keyboard.press('Tab');
            await gatePage.waitForTimeout(120);
            const m = await measureFocus(gatePage);
            if (!m) break;
            stops += 1;
            if (!m.intersects) {
                // One recheck after 400ms: on a loaded runner the
                // correction frame can land late; the jury9 defect
                // (still off-screen at 900ms) fails both measures.
                await gatePage.waitForTimeout(400);
                const recheck = await measureFocus(gatePage);
                if (recheck && !recheck.intersects) {
                    offenders.push(`#${i + 1} ${m.tag} "${m.text}" y=${recheck.rect.y}`);
                }
            }
            if (m.tag === 'SUMMARY' && ++summaries >= 2) break;
        }
        expect(stops, 'walk reached FAQ summaries').toBeGreaterThan(10);
        expect(offenders, 'off-viewport focus stops during walk').toEqual([]);
    });
});
