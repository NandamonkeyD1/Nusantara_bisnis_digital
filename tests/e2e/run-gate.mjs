// BND visual gate runner — `npm run gate:ui`
//
// Runs the Playwright REG-UI suite against production (or BND_BASE_URL) and
// prints a PASS/FAIL summary per spec. On the Muse VM it also:
//   1. starts the SSH tunnel relay to the VPS (Chromium cannot tunnel to
//      sslip.io through the egress proxy; the tunnel + host-resolver MAP
//      keeps real TLS to the production hostname),
//   2. loads test credentials from the VPS credential file into the child
//      environment (never printed, never committed).
// Elsewhere, set BND_BASE_URL + BND_SA_PASSWORD + BND_TENANT_PASSWORD and
// the relay steps are skipped automatically.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const BASE = process.env.BND_BASE_URL ?? 'https://novadex.124-156-206-95.sslip.io';
const RELAY_PORT = 18080;
const env = { ...process.env, BND_BASE_URL: BASE };

function portListening(port) {
    return new Promise((resolve) => {
        const s = net.connect({ port, host: '127.0.0.1' });
        s.once('connect', () => { s.end(); resolve(true); });
        s.once('error', () => resolve(false));
    });
}

let relayPid = null;

async function ensureRelay() {
    const host = new URL(BASE).hostname;
    if (!host.endsWith('.sslip.io')) return;
    env.BND_RELAY_SOCKS = `127.0.0.1:${RELAY_PORT}`;
    if (await portListening(RELAY_PORT)) return;
    console.log(`[gate] starting SSH SOCKS relay 127.0.0.1:${RELAY_PORT} -> hermes-vps (respawn loop)`);
    // The egress proxy kills long-lived SSH connections, so the relay runs
    // in a respawn loop for the duration of the gate run.
    const loop = spawn(
        'bash',
        ['-c', `while true; do ssh -N -D ${RELAY_PORT} -o ServerAliveInterval=15 -o ServerAliveCountMax=3 -o ExitOnForwardFailure=yes hermes-vps; sleep 2; done`],
        { detached: true, stdio: 'ignore' },
    );
    relayPid = loop.pid;
    loop.unref();
    for (let i = 0; i < 30 && !(await portListening(RELAY_PORT)); i++) {
        await new Promise((res) => setTimeout(res, 500));
    }
    if (!(await portListening(RELAY_PORT))) throw new Error('SSH SOCKS relay did not come up');
}

function stopRelay() {
    if (relayPid) {
        try {
            process.kill(-relayPid, 'SIGTERM');
        } catch {
            /* already gone */
        }
    }
}

function ensureCredentials() {
    if (env.BND_SA_PASSWORD && env.BND_TENANT_PASSWORD) return;
    console.log('[gate] loading test credentials from VPS (values are not printed)');
    const r = spawnSync('ssh', ['hermes-vps', 'cat /var/www/novadex/.initial-credentials'], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error('could not read VPS credential file; set BND_SA_PASSWORD/BND_TENANT_PASSWORD');
    const creds = {};
    for (const line of r.stdout.split('\n')) {
        const parts = line.split('|').map((s) => s.trim());
        if (parts.length >= 2 && parts[0].includes('@')) creds[parts[0]] = parts[1];
    }
    env.BND_SA_EMAIL = env.BND_SA_EMAIL ?? 'superadmin@novadex.com';
    env.BND_TENANT_EMAIL = env.BND_TENANT_EMAIL ?? 'busiti@example.com';
    env.BND_SA_PASSWORD = env.BND_SA_PASSWORD ?? creds[env.BND_SA_EMAIL];
    env.BND_TENANT_PASSWORD = env.BND_TENANT_PASSWORD ?? creds[env.BND_TENANT_EMAIL];
    if (!env.BND_SA_PASSWORD || !env.BND_TENANT_PASSWORD) throw new Error('credential file missing SA or tenant entry');
}

function ensureShotsDir() {
    if (env.BND_SHOTS_DIR) return;
    const preferred = path.join(os.homedir(), 'workspace', 'your_files', 'bnd-playwright-gate');
    env.BND_SHOTS_DIR = fs.existsSync(path.dirname(preferred)) ? preferred : 'test-results/shots';
}

await ensureRelay();
ensureCredentials();
ensureShotsDir();
fs.mkdirSync(env.BND_SHOTS_DIR, { recursive: true });

const started = Date.now();
const child = spawn('npx', ['playwright', 'test'], { env, stdio: 'inherit' });
const code = await new Promise((resolve) => child.on('close', resolve));
const seconds = ((Date.now() - started) / 1000).toFixed(1);

// Summarize per spec from the JSON report.
try {
    const report = JSON.parse(fs.readFileSync('test-results/results.json', 'utf8'));
    const perFile = new Map();
    const walk = (suite, file) => {
        const f = suite.file ?? file;
        for (const spec of suite.specs ?? []) {
            for (const t of spec.tests ?? []) {
                const key = f ?? 'unknown';
                const cur = perFile.get(key) ?? { pass: 0, fail: 0, skip: 0 };
                const status = t.results?.[t.results.length - 1]?.status;
                if (status === 'passed') cur.pass++;
                else if (status === 'skipped') cur.skip++;
                else cur.fail++;
                perFile.set(key, cur);
            }
        }
        for (const s of suite.suites ?? []) walk(s, f);
    };
    for (const s of report.suites ?? []) walk(s);
    console.log('\n================ BND VISUAL GATE SUMMARY ================');
    let tp = 0, tf = 0, ts = 0;
    for (const [file, c] of [...perFile.entries()].sort()) {
        const verdict = c.fail > 0 ? 'FAIL' : 'PASS';
        console.log(`${verdict}  ${path.basename(file)} — ${c.pass} passed, ${c.fail} failed, ${c.skip} skipped`);
        tp += c.pass; tf += c.fail; ts += c.skip;
    }
    console.log(`Overall: ${tf === 0 ? 'READY' : 'NOT READY'} — ${tp} passed, ${tf} failed, ${ts} skipped in ${seconds}s`);
    console.log(`Screenshots: ${env.BND_SHOTS_DIR}`);
} catch (e) {
    console.log(`[gate] summary unavailable (${e.message}); playwright exit code ${code} in ${seconds}s`);
}
stopRelay();
process.exit(code ?? 1);
