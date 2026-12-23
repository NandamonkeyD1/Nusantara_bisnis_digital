import { test, expect, PAGES, gotoGate, stateFor, measureOverflow } from '../helpers';

// REG-UI-5 — No horizontal page overflow; data tables scroll inside their
// container by design (and are excluded from the offender scan). The 1px
// allowance is sub-pixel rounding, proven by element inspection on
// 2026-12-08 (overflowX=1 with zero elements past the viewport).
// Landing hero stats must form balanced rows (no orphaned stat).

for (const p of PAGES) {
    test.describe(p.name, () => {
        const state = stateFor(p.auth);
        if (state) test.use({ storageState: state });

        test(`REG-UI-5: ${p.path} has no horizontal overflow`, async ({ gatePage }) => {
            await gotoGate(gatePage, p);
            const m = await measureOverflow(gatePage);
            expect(m.pageOverflow, 'document scrollWidth - clientWidth').toBeLessThanOrEqual(1);
            expect(m.offenders, 'elements past the viewport outside a scroll container').toEqual([]);
        });
    });
}

test.describe('landing hero stats', () => {
    test('REG-UI-5: hero stat items form balanced rows', async ({ gatePage }, testInfo) => {
        const landing = PAGES[0];
        await gotoGate(gatePage, landing);
        // HeroStat items carry data-hero-stat (values are Text, not
        // headings, since REG-A11Y-1 F7) inside a Grid (minWidth 140,
        // max 4): desktop 4-in-a-row, mobile 2+2.
        const rows = await gatePage.evaluate(() => {
            const stats = [...document.querySelectorAll('[data-hero-stat]')];
            const byTop = new Map<number, number>();
            for (const h of stats) {
                const top = h.getBoundingClientRect().top;
                const key = [...byTop.keys()].find((k) => Math.abs(k - top) <= 4) ?? Math.round(top);
                byTop.set(key, (byTop.get(key) ?? 0) + 1);
            }
            return [...byTop.values()];
        });
        expect(rows.length, `stat rows at ${testInfo.project.name}`).toBeGreaterThan(0);
        expect(Math.max(...rows) - Math.min(...rows), `stat rows ${rows.join('+')} must be balanced`).toBe(0);
    });
});
