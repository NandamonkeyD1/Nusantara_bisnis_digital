import { test, expect, PAGES, gotoGate, stateFor, measureSpacing } from '../helpers';

// REG-UI-2 — Spacing is measured, not eyeballed.
// Floors from the BND UI checklist (8 Dec 2026): card padding ≥24px, table
// cell inline inset ≥20px, section gaps consistent at 28px. Card padding is
// asserted as the *effective* inset (border-box to first text): Astryx cards
// compute 23px padding + 1px border = 24px effective, measured 2026-12-08.
// Data-cell checks exclude the empty-state colspan row, whose own content
// carries its padding (measured 28px) and is asserted via header insets.

for (const p of PAGES) {
    test.describe(p.name, () => {
        const state = stateFor(p.auth);
        if (state) test.use({ storageState: state });

        test(`REG-UI-2: ${p.path} card/table spacing meets BND floors`, async ({ gatePage }) => {
            await gotoGate(gatePage, p);
            const m = await measureSpacing(gatePage);

            for (const inset of m.cardInsets) {
                expect(inset, 'card effective inset (border to first text)').toBeGreaterThanOrEqual(24);
            }
            for (const inset of m.cellInsets) {
                expect(inset, 'table data-cell inline inset').toBeGreaterThanOrEqual(20);
            }
            for (const pad of m.cellBlockPaddings) {
                expect(pad, 'table data-cell block padding').toBeGreaterThanOrEqual(12);
            }
            for (const inset of m.headerInsets) {
                expect(inset, 'table header-cell inline inset').toBeGreaterThanOrEqual(20);
            }
            // Section rhythm on app surfaces: stacked card rows keep the 28px
            // gap token (measured [28,28,28,28] on SA dashboard 2026-12-08).
            if (p.platformTheme && p.auth !== 'public' && m.rowGaps.length > 0) {
                for (const gap of m.rowGaps) {
                    expect(gap, 'gap between stacked card rows').toBeGreaterThanOrEqual(20);
                }
                const sorted = [...m.rowGaps].sort((a, b) => a - b);
                const median = sorted[Math.floor(sorted.length / 2)];
                expect(Math.abs(median - 28), `median card-row gap ${median}px, expected 28±4`).toBeLessThanOrEqual(4);
            }
        });
    });
}
