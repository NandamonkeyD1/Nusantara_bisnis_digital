// Two-pass production build with Astryx CSS pruning.
//
// Pass 1 builds unpruned (its JS is the ground truth for which
// Astryx classes can ever be applied), scripts/prune-css.mjs emits
// pruned CSS sources, pass 2 rebuilds with PRUNED_CSS=1 so Vite
// aliases the Astryx + theme CSS imports to the pruned sources and
// hashes every asset (and JS mapDeps) correctly.
//
// Usage: node scripts/build.mjs [--ssr]
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const withSsr = process.argv.includes('--ssr');

function run(label, command, args, env = {}) {
    console.log(`\n=== build: ${label} ===`);
    const r = spawnSync(command, args, {
        cwd: ROOT,
        stdio: 'inherit',
        env: { ...process.env, ...env },
        shell: process.platform === 'win32',
    });
    if (r.status !== 0) {
        console.error(`build: ${label} failed (exit ${r.status})`);
        process.exit(r.status ?? 1);
    }
}

const vp = process.platform === 'win32' ? 'vp.cmd' : 'vp';
run('pass 1 (unpruned, token ground truth)', vp, ['build']);
if (withSsr) run('pass 1 SSR', vp, ['build', '--ssr']);
run('prune Astryx CSS sources', process.execPath, ['scripts/prune-css.mjs']);
run('pass 2 (pruned CSS)', vp, ['build'], { PRUNED_CSS: '1' });
if (withSsr) run('pass 2 SSR', vp, ['build', '--ssr'], { PRUNED_CSS: '1' });
console.log('\nbuild: done');
