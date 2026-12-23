import { test as base, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

// Shared measurements for the REG-UI specs. Astryx-internal selectors live
// ONLY here, so a markup change breaks one file, not every spec.

export const SA_STATE = 'tests/e2e/.auth/sa.json';
export const TENANT_STATE = 'tests/e2e/.auth/tenant.json';

export interface GatePage {
    path: string;
    name: string;
    auth: 'public' | 'sa' | 'tenant';
    // Expected h1 computed size (px) per width class, measured on production
    // 2026-12-08 with true device emulation (isMobile meta-viewport): app
    // pages render 26px on phones, not the 31px a bare 390px window shows.
    // Tolerance ±3px in REG-UI-1.
    h1: { desktop: number; mobile: number };
    platformTheme: boolean; // false for tenant sites (own branding, no data-theme)
}

export const PAGES: GatePage[] = [
    { path: '/', name: 'landing', auth: 'public', h1: { desktop: 60, mobile: 36 }, platformTheme: true },
    { path: '/harga', name: 'harga', auth: 'public', h1: { desktop: 60, mobile: 36 }, platformTheme: true },
    // Login h1 = judul form (Heading-1 token 31/26) sejak REG-A11Y-1 F5;
    // sebelumnya h1 adalah teks branding 39/30.
    { path: '/login', name: 'login', auth: 'public', h1: { desktop: 31, mobile: 26 }, platformTheme: true },
    { path: '/superadmin/dashboard', name: 'sa-dashboard', auth: 'sa', h1: { desktop: 31, mobile: 26 }, platformTheme: true },
    { path: '/superadmin/tenants', name: 'sa-tenants', auth: 'sa', h1: { desktop: 31, mobile: 26 }, platformTheme: true },
    { path: '/app/dashboard', name: 'tenant-dashboard', auth: 'tenant', h1: { desktop: 31, mobile: 26 }, platformTheme: true },
    { path: '/app/konten/produk', name: 'tenant-produk', auth: 'tenant', h1: { desktop: 31, mobile: 26 }, platformTheme: true },
    { path: '/s/warung-makan-bu-siti', name: 'tenant-site', auth: 'public', h1: { desktop: 48, mobile: 30 }, platformTheme: false },
];

export function stateFor(auth: GatePage['auth']): string | undefined {
    if (auth === 'sa') return SA_STATE;
    if (auth === 'tenant') return TENANT_STATE;
    return undefined;
}

export function schemeOf(projectName: string): 'light' | 'dark' {
    return projectName.endsWith('dark') ? 'dark' : 'light';
}

export function widthClassOf(projectName: string): 'desktop' | 'mobile' {
    return projectName.startsWith('mobile') ? 'mobile' : 'desktop';
}

/**
 * Gate fixture: seeds the BND theme preference for the project scheme and
 * fails the test if the page emits console errors or uncaught exceptions.
 * A clean console is part of every REG-UI spec (checklist item: verified,
 * not assumed).
 */
export const test = base.extend<{ gatePage: Page }>({
    gatePage: async ({ page }, use, testInfo) => {
        const scheme = schemeOf(testInfo.project.name);
        await page.addInitScript((s) => {
            try {
                localStorage.setItem('bnd.theme', s);
            } catch {
                /* storage unavailable: colorScheme emulation still applies */
            }
        }, scheme);
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
        page.on('console', (m) => {
            if (m.type() !== 'error') return;
            const text = m.text();
            // Validation 422s are expected product behavior that specs
            // exercise on purpose (login failure, tenant contact form);
            // Chrome logs them as resource errors. JS exceptions and
            // every other console error still fail the gate.
            if (/Failed to load resource.*status of 422/.test(text)) return;
            errors.push(`console: ${text.slice(0, 300)}`);
        });
        await use(page);
        expect(errors, 'page must be free of console errors and uncaught exceptions').toEqual([]);
    },
});

export { expect };

export async function gotoGate(page: Page, p: GatePage): Promise<void> {
    const resp = await page.goto(p.path, { waitUntil: 'domcontentloaded' });
    expect(resp, `navigation to ${p.path}`).not.toBeNull();
    expect(resp!.status(), `HTTP status for ${p.path}`).toBe(200);
    // Ready = a visible top heading. Mobile /login keeps its brand h1 in the
    // hidden desktop panel (zero-size, measured 2026-12-08); the visible
    // heading there is the form's h2. REG-UI-1 still measures the h1 token.
    await expect(page.locator('h1:visible, h2:visible').first()).toBeVisible();
}

export async function shot(page: Page, name: string): Promise<void> {
    const dir = process.env.BND_SHOTS_DIR ?? 'test-results/shots';
    fs.mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: false });
}

// --- Browser-side measurements (run inside page.evaluate) ---

export interface HeadingMeasure {
    size: number;
    weight: number;
    color: string;
    text: string;
}

export async function measureHeading(page: Page): Promise<HeadingMeasure> {
    return page.evaluate(() => {
        const h1 = document.querySelector('h1');
        if (!h1) throw new Error('no h1 on page');
        const cs = getComputedStyle(h1);
        return {
            size: parseFloat(cs.fontSize),
            weight: parseInt(cs.fontWeight, 10),
            color: cs.color,
            text: (h1.textContent ?? '').trim().slice(0, 60),
        };
    });
}

export interface SpacingMeasure {
    cardInsets: number[]; // effective left inset (border-box -> first text) per visible card
    cellInsets: number[]; // paddingInlineStart of data cells (empty-state colspan excluded)
    cellBlockPaddings: number[];
    headerInsets: number[];
    rowGaps: number[]; // vertical gaps between stacked card rows
}

export async function measureSpacing(page: Page): Promise<SpacingMeasure> {
    return page.evaluate(() => {
        const px = (v: string) => parseFloat(v);
        const cardInsets: number[] = [];
        const cardRects: DOMRect[] = [];
        document.querySelectorAll('.astryx-card').forEach((card) => {
            const cr = card.getBoundingClientRect();
            if (cr.width < 120 || cr.height < 40) return;
            cardRects.push(cr);
            const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
            let node: Node | null;
            while ((node = walker.nextNode())) {
                if ((node.textContent ?? '').trim()) {
                    // Table-cell text is governed by the cell-inset floor
                    // (≥20px, asserted separately), not the card floor.
                    if (node.parentElement?.closest('td, th')) continue;
                    const range = document.createRange();
                    range.selectNodeContents(node);
                    const r = range.getBoundingClientRect();
                    if (r.width > 0) {
                        cardInsets.push(Math.round(r.left - cr.left));
                        break;
                    }
                }
            }
        });
        const cellInsets: number[] = [];
        const cellBlockPaddings: number[] = [];
        document.querySelectorAll('tbody td').forEach((td) => {
            const colspan = td.getAttribute('colspan');
            if (colspan && parseInt(colspan, 10) > 1) return; // empty-state row
            if (td.querySelector('.astryx-empty-state')) return;
            const cs = getComputedStyle(td);
            cellInsets.push(px(cs.paddingInlineStart));
            cellBlockPaddings.push(px(cs.paddingTop));
        });
        const headerInsets: number[] = [];
        document.querySelectorAll('thead th').forEach((th) => {
            headerInsets.push(px(getComputedStyle(th).paddingInlineStart));
        });
        // Vertical gaps between rows of cards (cards grouped by top edge).
        const rows: { top: number; bottom: number }[] = [];
        for (const r of cardRects) {
            const row = rows.find((x) => Math.abs(x.top - r.top) <= 4);
            if (row) row.bottom = Math.max(row.bottom, r.bottom);
            else rows.push({ top: r.top, bottom: r.bottom });
        }
        rows.sort((a, b) => a.top - b.top);
        const rowGaps: number[] = [];
        for (let i = 1; i < rows.length; i++) {
            const gap = Math.round(rows[i].top - rows[i - 1].bottom);
            if (gap >= 0 && gap <= 120) rowGaps.push(gap);
        }
        return { cardInsets, cellInsets, cellBlockPaddings, headerInsets, rowGaps };
    });
}

export interface ThemeMeasure {
    theme: string | null;
    bodyBg: string;
    headingColor: string;
    headingBg: string; // effective background behind the h1 (first opaque ancestor)
}

export async function measureTheme(page: Page): Promise<ThemeMeasure> {
    return page.evaluate(() => {
        const h1 = document.querySelector('h1');
        let bg = getComputedStyle(document.body).backgroundColor;
        let el: Element | null = h1;
        while (el) {
            const c = getComputedStyle(el).backgroundColor;
            if (c && c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') {
                bg = c;
                break;
            }
            el = el.parentElement;
        }
        return {
            theme: document.documentElement.getAttribute('data-theme'),
            bodyBg: getComputedStyle(document.body).backgroundColor,
            headingColor: h1 ? getComputedStyle(h1).color : '',
            headingBg: bg,
        };
    });
}

export function contrastRatio(fg: string, bg: string): number {
    const parse = (c: string): [number, number, number] => {
        const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (!m) throw new Error(`unparseable color ${c}`);
        return [Number(m[1]), Number(m[2]), Number(m[3])];
    };
    const lum = ([r, g, b]: [number, number, number]) => {
        const f = (v: number) => {
            const s = v / 255;
            return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const l1 = lum(parse(fg));
    const l2 = lum(parse(bg));
    const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
    return (hi + 0.05) / (lo + 0.05);
}

export async function measureWordBreaks(page: Page): Promise<string[]> {
    return page.evaluate(() => {
        const guarded = new Set<Element>();
        document.querySelectorAll('h1, h2, thead th').forEach((el) => guarded.add(el));
        document.querySelectorAll('body *').forEach((el) => {
            if (el.children.length === 0 && /Rp[\d.]/.test(el.textContent ?? '')) guarded.add(el);
        });
        const offenders: string[] = [];
        for (const el of guarded) {
            const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            let node: Node | null;
            while ((node = walker.nextNode())) {
                const text = node.textContent ?? '';
                for (const m of text.matchAll(/\S+/g)) {
                    const range = document.createRange();
                    range.setStart(node, m.index);
                    range.setEnd(node, m.index + m[0].length);
                    if (range.getClientRects().length > 1) offenders.push(m[0]);
                }
            }
        }
        return offenders;
    });
}

export interface OverflowMeasure {
    pageOverflow: number;
    offenders: string[];
}

export async function measureOverflow(page: Page): Promise<OverflowMeasure> {
    return page.evaluate(() => {
        const doc = document.documentElement;
        const pageOverflow = doc.scrollWidth - doc.clientWidth;
        const offenders: string[] = [];
        for (const el of document.querySelectorAll('body *')) {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.right <= doc.clientWidth + 1) continue;
            let p: Element | null = el;
            let inScroller = false;
            while (p) {
                const ox = getComputedStyle(p).overflowX;
                // auto/scroll: scrolls internally. hidden/clip: clips the
                // overflow (e.g. tenant-site hero cover image), so the page
                // itself never scrolls sideways — the thing REG-UI-5 guards.
                if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') {
                    inScroller = true;
                    break;
                }
                p = p.parentElement;
            }
            if (!inScroller) offenders.push(`${el.tagName}.${String(el.className).slice(0, 60)}`);
        }
        return { pageOverflow, offenders: offenders.slice(0, 10) };
    });
}

/**
 * Contrast of the h1 text against the pixels actually rendered behind it.
 * Needed for tenant sites, whose hero background is a photo + gradient
 * overlay: computed backgroundColor walks up to white and lies. Samples
 * pixels along the h1 box edges (background, not glyphs) from a screenshot
 * clip and returns the worst (lowest) contrast among the samples.
 */
export async function measureHeadingPixelContrast(page: Page): Promise<number> {
    const h1 = page.locator('h1').first();
    const box = await h1.boundingBox();
    if (!box) throw new Error('h1 has no bounding box');
    const color = await h1.evaluate((el) => getComputedStyle(el).color);
    const clip = {
        x: Math.max(0, box.x - 4),
        y: Math.max(0, box.y - 4),
        width: box.width + 8,
        height: box.height + 8,
    };
    const png = await page.screenshot({ clip });
    const samples = await page.evaluate(async (b64: string) => {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('screenshot decode failed'));
            img.src = `data:image/png;base64,${b64}`;
        });
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        const pts: [number, number][] = [
            [2, 2],
            [img.width - 3, 2],
            [2, img.height - 3],
            [img.width - 3, img.height - 3],
            [Math.floor(img.width / 2), 2],
            [Math.floor(img.width / 2), img.height - 3],
            [2, Math.floor(img.height / 2)],
            [img.width - 3, Math.floor(img.height / 2)],
        ];
        return pts.map(([x, y]) => {
            const d = ctx.getImageData(x, y, 1, 1).data;
            return `rgb(${d[0]}, ${d[1]}, ${d[2]})`;
        });
    }, png.toString('base64'));
    return Math.min(...samples.map((s) => contrastRatio(color, s)));
}
