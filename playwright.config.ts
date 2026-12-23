import { defineConfig } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// BND visual regression gate (REG-UI-1..5 + REG-EFFECTS-1).
// Runs against a production surface (default: live production via the VM relay).
// See tests/e2e/README.md for how to run and how the relay works.

const baseURL = process.env.BND_BASE_URL ?? 'https://novadex.124-156-206-95.sslip.io';

// Reuse the Chromium build already cached on this VM when present, so the gate
// does not need a browser download. Override with BND_CHROMIUM_EXE.
function detectChromium(): string | undefined {
    if (process.env.BND_CHROMIUM_EXE) return process.env.BND_CHROMIUM_EXE;
    const cache = path.join(os.homedir(), '.cache', 'ms-playwright');
    const candidates = [
        'chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell',
        'chromium-1248/chrome-linux/chrome',
    ];
    for (const c of candidates) {
        const p = path.join(cache, c);
        if (fs.existsSync(p)) return p;
    }
    return undefined;
}

// When BND_RELAY_SOCKS is set (run-gate.mjs starts an SSH SOCKS relay to the
// VPS), route all traffic through it: Chromium on the Muse VM cannot reach
// sslip.io or font CDNs directly, and the relay resolves DNS on the VPS so
// TLS stays genuine for every host.
const relaySocks = process.env.BND_RELAY_SOCKS;
const launchArgs = ['--no-sandbox'];
if (relaySocks) {
    launchArgs.push(`--proxy-server=socks5://${relaySocks}`);
}

const widths = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'mobile', width: 390, height: 844 },
] as const;

export default defineConfig({
    testDir: './tests/e2e',
    fullyParallel: false,
    workers: 2,
    forbidOnly: true,
    retries: 1, // pre-deploy gate: one retry absorbs relay/network flakes; pass-on-retry is reported as flaky
    timeout: 90_000,
    reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
    use: {
        baseURL,
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
        actionTimeout: 15_000,
        navigationTimeout: 60_000,
        launchOptions: {
            executablePath: detectChromium(),
            args: launchArgs,
            env: {
                ...process.env,
                https_proxy: '',
                HTTPS_PROXY: '',
                http_proxy: '',
                HTTP_PROXY: '',
                all_proxy: '',
                ALL_PROXY: '',
                no_proxy: '*',
                NO_PROXY: '*',
            },
        },
    },
    projects: [
        { name: 'setup', testMatch: /auth\.setup\.ts/ },
        ...widths.flatMap((w) =>
            (['light', 'dark'] as const).map((scheme) => ({
                name: `${w.name}-${scheme}`,
                testMatch: /.*\.spec\.ts/,
                dependencies: ['setup'],
                use: {
                    viewport: { width: w.width, height: w.height },
                    colorScheme: scheme,
                    reducedMotion: 'reduce' as const,
                    ...(w.name === 'mobile' ? { hasTouch: true, isMobile: true } : {}),
                },
            })),
        ),
    ],
});
