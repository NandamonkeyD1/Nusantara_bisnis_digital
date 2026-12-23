import { test, expect, PAGES, gotoGate, stateFor, schemeOf, measureTheme, contrastRatio, measureHeadingPixelContrast, shot } from '../helpers';

// REG-UI-3 — Light AND dark, verified per page.
// Every project runs one scheme; this spec asserts the scheme actually
// applied (data-theme + ground color), that the h1 stays readable against
// its effective background (WCAG contrast ≥4.5 for platform pages, ≥3 for
// the tenant site's large display heading over its branded hero), and saves
// a screenshot artifact for human review. Ground colors measured on
// production 2026-12-08: light rgb(240,242,245), dark rgb(24,25,26).

const GROUND = { light: 'rgb(240, 242, 245)', dark: 'rgb(24, 25, 26)' } as const;

for (const p of PAGES) {
    test.describe(p.name, () => {
        const state = stateFor(p.auth);
        if (state) test.use({ storageState: state });

        test(`REG-UI-3: ${p.path} renders readably in the project scheme`, async ({ gatePage }, testInfo) => {
            await gotoGate(gatePage, p);
            const scheme = schemeOf(testInfo.project.name);
            const m = await measureTheme(gatePage);
            await shot(gatePage, `reg-ui-3-${p.name}-${testInfo.project.name}`);

            if (p.platformTheme) {
                expect(m.theme, 'html[data-theme] must match the project scheme').toBe(scheme);
                expect(m.bodyBg, 'page ground color').toBe(GROUND[scheme]);
                expect(contrastRatio(m.headingColor, m.headingBg), 'h1 contrast vs its background').toBeGreaterThanOrEqual(4.5);
            } else {
                // Tenant sites resolve their own mode (visitor choice >
                // tenant default > device preference). With no stored
                // visitor choice and the demo tenant defaulting to
                // auto, html[data-theme] must follow the project
                // scheme in both modes. The heading must still read
                // against its hero; the hero background is a photo +
                // gradient, so contrast is measured against rendered
                // pixels behind the h1, not computed colors.
                expect(m.theme, 'tenant html[data-theme] must match the project scheme').toBe(scheme);
                const ratio = await measureHeadingPixelContrast(gatePage);
                expect(ratio, 'tenant-site h1 contrast vs rendered hero pixels').toBeGreaterThanOrEqual(3);
            }
        });
    });
}
