// Generate pruned Astryx CSS sources for the second build pass.
//
// Why: `@astryxdesign/core/astryx.css` is a pre-compiled monolith
// (all 174 components, ~332KB raw). The app imports ~60 components,
// so most of @layer astryx-base never matches anything — but the
// browser still downloads, parses and style-matches it before first
// paint (jury6 LCP diagnosis: render-blocking CSS is the largest
// single contributor to home element-render-delay).
//
// Method (ground truth = the built JS, not source guessing):
//   1. Pass 1 (`vp build`) produces JS chunks. Stylex emits class
//      names as string literals, so a class that can ever be
//      applied is a token in some chunk (client + SSR bundle).
//   2. This script drops a selector branch only when it carries
//      Astryx classes (x<hash> or astryx-*) and at least one is
//      absent from the token set; a rule whose branches mix used
//      and unused classes keeps its used branches. Rules with no
//      Astryx class (elements, :root, @property, our .bnd-* /
//      .leaflet-* rules, Tailwind's utilities layer) are always
//      kept.
//   3. Fixpoint: a dropped rule that defines a CSS variable
//      referenced by a kept rule is restored (component-scoped
//      vars can be defined by a parent component's class).
//   4. @keyframes referenced only by dropped rules are dropped.
//   5. Pruned sources land in resources/css/generated/ (gitignored)
//      and pass 2 builds with PRUNED_CSS=1, which aliases the two
//      CSS imports to them (vite.config.ts). Vite then hashes the
//      final CSS and JS mapDeps correctly — no post-build renaming,
//      no stale immutable-cache traps.
//
// Verification: gate:ui (REG-UI-1..5 computed-style/spacing/theme
// specs + REG-A11Y-1) plus the computed-style snapshot diff in
// .shots-jury6/evidence/ run against the pruned build; a missing
// rule fails those loudly. Orchestrated by scripts/build.mjs.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS_DIR = path.join(ROOT, 'public/build/assets');
const GENERATED_DIR = path.join(ROOT, 'resources/css/generated');

const ASTRYX_CLASS = /^(x[0-9a-z]{4,}|astryx-)/;
const CLASS_IN_SELECTOR = /\.((?:\\.|[a-zA-Z0-9_-])+)/g;
const TOKEN = /\b[a-zA-Z][a-zA-Z0-9_-]{2,}\b/g;

const SOURCES = [
    {
        from: path.join(ROOT, 'node_modules/@astryxdesign/core/dist/astryx.css'),
        to: path.join(GENERATED_DIR, 'astryx-pruned.css'),
        label: 'astryx.css',
    },
    {
        from: path.join(ROOT, 'resources/js/themes/novadex.css'),
        to: path.join(GENERATED_DIR, 'novadex-theme-pruned.css'),
        label: 'novadex.css (theme)',
    },
];

function classesOf(selector) {
    const out = [];
    for (const m of selector.matchAll(CLASS_IN_SELECTOR)) {
        out.push(m[1].replace(/\\(.)/g, '$1'));
    }
    return out;
}

async function collectTokens() {
    const tokens = new Set();
    const files = (await readdir(ASSETS_DIR)).filter((f) => f.endsWith('.js'));
    for (const f of files) {
        const code = await readFile(path.join(ASSETS_DIR, f), 'utf8');
        for (const m of code.matchAll(TOKEN)) tokens.add(m[0]);
    }
    // SSR bundle renders the same components; include it so a class
    // reachable only through an SSR-only path is never pruned.
    try {
        const ssr = await readFile(path.join(ROOT, 'bootstrap/ssr/app.js'), 'utf8');
        for (const m of ssr.matchAll(TOKEN)) tokens.add(m[0]);
    } catch {
        // SSR bundle absent (client-only build): client chunks suffice.
    }
    return tokens;
}

function pruneCss(css, tokens) {
    const root = postcss.parse(css);
    const dropped = new Set();
    const stats = { rules: 0, droppedRules: 0, droppedKeyframes: 0 };

    const inUtilitiesLayer = (node) => {
        let p = node.parent;
        while (p) {
            if (p.type === 'atrule' && p.name === 'layer' && p.params.trim() === 'utilities') return true;
            p = p.parent;
        }
        return false;
    };

    // Astryx builds semantic classes at runtime as `astryx-<name>`
    // from registry keys ("segmented-control"), so the full class
    // literal never appears in JS — the bare name token does.
    const classUsed = (c) => {
        if (tokens.has(c)) return true;
        if (c.startsWith('astryx-')) {
            const rest = c.slice('astryx-'.length);
            return tokens.has(rest) || tokens.has(rest.split('--')[0]);
        }
        return false;
    };

    // Split a selector list into top-level branches (commas inside
    // :not()/:is() parens or attribute brackets do not split), so a
    // rule mixing a used branch with an unused one keeps the used
    // branch instead of being dropped whole.
    const splitBranches = (selector) => {
        const branches = [];
        let depth = 0;
        let current = '';
        for (const ch of selector) {
            if (ch === '(' || ch === '[') depth += 1;
            else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
            if (ch === ',' && depth === 0) {
                branches.push(current.trim());
                current = '';
            } else {
                current += ch;
            }
        }
        if (current.trim()) branches.push(current.trim());
        return branches;
    };

    const branchKept = (branch) => {
        const astryx = classesOf(branch).filter((c) => ASTRYX_CLASS.test(c));
        return astryx.length === 0 || astryx.every(classUsed);
    };

    root.walkRules((rule) => {
        stats.rules += 1;
        if (inUtilitiesLayer(rule)) return;
        const branches = splitBranches(rule.selector);
        const kept = branches.filter(branchKept);
        if (kept.length === branches.length) return;
        if (kept.length === 0) {
            dropped.add(rule);
        } else {
            rule.selector = kept.join(', ');
            stats.trimmedRules = (stats.trimmedRules ?? 0) + 1;
        }
    });

    // Variable fixpoint: restore definers of vars used by kept rules.
    const varRefsOf = (rule) => {
        const refs = new Set();
        rule.walkDecls((d) => {
            for (const m of d.value.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)/g)) refs.add(m[1]);
        });
        return refs;
    };
    const varDefsOf = (rule) => {
        const defs = new Set();
        rule.walkDecls((d) => {
            if (d.prop.startsWith('--')) defs.add(d.prop);
        });
        return defs;
    };
    let changed = true;
    while (changed) {
        changed = false;
        const needed = new Set();
        root.walkRules((rule) => {
            if (!dropped.has(rule)) for (const v of varRefsOf(rule)) needed.add(v);
        });
        for (const rule of [...dropped]) {
            for (const v of varDefsOf(rule)) {
                if (needed.has(v)) {
                    dropped.delete(rule);
                    changed = true;
                    break;
                }
            }
        }
    }

    // Keyframes: keep only names referenced by kept rules.
    const animNames = new Set();
    root.walkRules((rule) => {
        if (dropped.has(rule)) return;
        rule.walkDecls((d) => {
            if (d.prop === 'animation-name') {
                for (const n of d.value.split(',')) animNames.add(n.trim());
            } else if (d.prop === 'animation') {
                for (const part of d.value.split(',')) {
                    const first = part.trim().split(/\s+/)[0];
                    if (first) animNames.add(first);
                }
            }
        });
    });
    root.walkAtRules('keyframes', (at) => {
        if (!animNames.has(at.params.trim())) {
            at.remove();
            stats.droppedKeyframes += 1;
        }
    });

    for (const rule of dropped) {
        rule.remove();
        stats.droppedRules += 1;
    }
    // Remove grouping at-rules left empty (repeat: nesting).
    let emptied = true;
    while (emptied) {
        emptied = false;
        root.walkAtRules((at) => {
            if (['media', 'supports', 'layer', 'scope', 'container'].includes(at.name) && at.nodes && at.nodes.length === 0) {
                at.remove();
                emptied = true;
            }
        });
    }
    return { css: root.toString(), stats };
}

const tokens = await collectTokens();
console.log(`prune-css: ${tokens.size} JS tokens collected`);
await mkdir(GENERATED_DIR, { recursive: true });
for (const source of SOURCES) {
    const before = await readFile(source.from, 'utf8');
    const { css, stats } = pruneCss(before, tokens);
    await writeFile(
        source.to,
        `/* GENERATED by scripts/prune-css.mjs from ${source.label} — do not edit.\n   Unused Astryx component rules removed; see that script. */\n${css}`,
    );
    console.log(
        `prune-css: ${source.label} ${before.length}B -> ${css.length}B (${stats.droppedRules}/${stats.rules} rules, ${stats.droppedKeyframes} keyframes dropped)`,
    );
}
console.log('prune-css: done');
