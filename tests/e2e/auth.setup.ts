import { test as setup, expect } from '@playwright/test';
import { SA_STATE, TENANT_STATE } from './helpers';

// Real-session auth: log in through the actual form, once per role, and save
// storageState for the specs. Credentials come from the environment only
// (run-gate.mjs fetches them from the VPS credential file on this VM).
// Identity headers (x-sandbox-user-id and kin) are FORBIDDEN in BND tests.

async function login(page: import('@playwright/test').Page, email: string, password: string, statePath: string) {
    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    await page.locator('input[type="email"], input[name="email"]').first().fill(email);
    await page.locator('input[type="password"]').first().fill(password);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 30_000 });
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await page.context().storageState({ path: statePath });
}

setup('authenticate as super admin', async ({ page }) => {
    const email = process.env.BND_SA_EMAIL ?? 'superadmin@novadex.com';
    const password = process.env.BND_SA_PASSWORD;
    if (!password) throw new Error('BND_SA_PASSWORD is not set (run via npm run gate:ui)');
    await login(page, email, password, SA_STATE);
});

setup('authenticate as tenant', async ({ page }) => {
    const email = process.env.BND_TENANT_EMAIL ?? 'busiti@example.com';
    const password = process.env.BND_TENANT_PASSWORD;
    if (!password) throw new Error('BND_TENANT_PASSWORD is not set (run via npm run gate:ui)');
    await login(page, email, password, TENANT_STATE);
});
