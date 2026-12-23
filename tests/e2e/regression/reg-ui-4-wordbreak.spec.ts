import { test, expect, PAGES, gotoGate, stateFor, measureWordBreaks } from '../helpers';

// REG-UI-4 — No mid-word breaks in headings, table headers, or Rp values.
// A guarded word split across lines yields more than one Range client rect.
// This spec caught a real bug on its first probe (2026-12-08): SA tenants
// headers LANGGANAN/TERDAFTAR broke mid-word at desktop, and every tenant
// Products header broke at 390px because columns had no width floors and
// crushed instead of scrolling. Fixed by column floors (commit 74adc8b);
// this spec is the receipt that it cannot silently return.

for (const p of PAGES) {
    test.describe(p.name, () => {
        const state = stateFor(p.auth);
        if (state) test.use({ storageState: state });

        test(`REG-UI-4: ${p.path} headings/headers/Rp values never break mid-word`, async ({ gatePage }) => {
            await gotoGate(gatePage, p);
            const offenders = await measureWordBreaks(gatePage);
            expect(offenders, 'words split across lines').toEqual([]);
        });
    });
}
