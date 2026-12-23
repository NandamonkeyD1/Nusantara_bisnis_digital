import { test, expect, PAGES, gotoGate, stateFor, widthClassOf, measureHeading } from '../helpers';

// REG-UI-1 — Computed heading style equals the Astryx token.
// Catches the 8 Dec 2026 cascade-layer regression, where Tailwind preflight
// (h1{font-size:inherit}) silently flattened every Astryx heading to
// 16px/400 while screenshots still "looked fine".
// Expected sizes were measured on production 2026-12-08; tolerance ±3px
// absorbs sub-pixel/token rounding, never a token change.

for (const p of PAGES) {
    test.describe(p.name, () => {
        const state = stateFor(p.auth);
        if (state) test.use({ storageState: state });

        test(`REG-UI-1: ${p.path} h1 uses its Astryx token, not preflight 16px`, async ({ gatePage }, testInfo) => {
            await gotoGate(gatePage, p);
            const m = await measureHeading(gatePage);
            // The regression signature, on every page, unconditionally:
            expect(m.size, `h1 "${m.text}" must never render at preflight 16px`).not.toBe(16);
            expect(m.weight, `h1 "${m.text}" weight`).toBeGreaterThanOrEqual(600);
            // The page's own token:
            const expected = p.h1[widthClassOf(testInfo.project.name)];
            expect(Math.abs(m.size - expected), `h1 "${m.text}" = ${m.size}px/${m.weight}, expected ${expected}px±3`).toBeLessThanOrEqual(3);
        });
    });
}
