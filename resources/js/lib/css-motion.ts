import { useEffect, useRef, type RefObject } from 'react';

/**
 * Motion tanpa GSAP untuk permukaan auth (diet JS): entrance, float,
 * ken-burns, dan shake cukup dengan Web Animations API — halaman
 * login/register tidak lagi mengambil chunk GSAP (~27KB gzip)
 * hanya untuk animasi dekoratif. Aturan yang sama dengan
 * lib/motion.ts: transform/opacity saja, tidak pernah
 * visibility:hidden (REG-A11Y-1 F1 — kontrol harus tetap bisa
 * di-Tab), berhenti total di bawah prefers-reduced-motion, dan
 * anti-flash dengan semantik jendela yang sama seperti
 * lib/motion.ts: hanya pada muatan dokumen awal, elemen yang
 * sudah terlihat di viewport ketika dokumen sudah hidup >250ms
 * dibiarkan dalam keadaan akhir agar tidak berkedip dari
 * opacity 0. Jamnya performance.now() — origin-nya time origin
 * dokumen (kira-kira awal navigasi), BUKAN saat hidrasi/mount.
 * Jendela anti-flash mati sesudah batch entrance pertama (atau
 * bila modul ini baru termuat lewat navigasi SPA), jadi entrance
 * tetap bermain pada navigasi SPA ke halaman auth dan pada
 * mount berikutnya; konten yang baru muncul itu segar dan harus
 * beranimasi.
 */

export function prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const EASE = 'cubic-bezier(0.25, 0.46, 0.45, 0.94)';

/** Anti-flash hanya berlaku pada muatan dokumen awal. */
let antiFlashActive = true;

function endAntiFlash(): void {
    antiFlashActive = false;
}

/**
 * Matikan jendela anti-flash sesudah flush microtask saat ini,
 * agar batch saudara dari mount awal yang sama masih melihatnya
 * aktif (setara scheduleEndAntiFlash di lib/motion.ts).
 */
function scheduleEndAntiFlash(): void {
    if (antiFlashActive) {
        setTimeout(endAntiFlash, 0);
    }
}

/**
 * Modul ini bisa baru termuat saat navigasi SPA (mis. beranda ->
 * login): antiFlashActive masih true padahal dokumen sudah lama
 * hidup, jadi tanpa cek ini entrance SPA akan selalu terlewat.
 * Payload Inertia awal menyimpan URL dokumen pertama; bila path
 * saat ini berbeda, navigasi SPA sudah terjadi dan jendela
 * anti-flash tidak berlaku. Payload tidak terbaca -> andalkan
 * flag modul saja.
 */
function endAntiFlashIfSpaNavigation(): void {
    if (!antiFlashActive || typeof document === 'undefined') {
        return;
    }
    try {
        const script = document.querySelector('script[data-page="app"]');
        const initialUrl = script?.textContent ? (JSON.parse(script.textContent) as { url?: unknown }).url : null;
        if (
            typeof initialUrl === 'string' &&
            new URL(initialUrl, window.location.origin).pathname !== window.location.pathname
        ) {
            endAntiFlash();
        }
    } catch {
        // Payload bukan JSON: tidak ada bukti navigasi SPA.
    }
}

/** True bila elemen di layar dan paint awal sudah menampilkannya. */
function alreadySeen(el: Element): boolean {
    if (!antiFlashActive || typeof window === 'undefined' || performance.now() <= 250) {
        return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < window.innerHeight;
}

/**
 * Entrance stagger untuk keturunan `[data-enter]` (atau elemen itu
 * sendiri bila tidak ada penanda), setara useEntrance di
 * lib/motion.ts tetapi WAAPI. `data-enter="scale"` naik dengan
 * skala lembut.
 */
export function useCssEntrance<T extends HTMLElement>(deps: unknown[] = []): RefObject<T | null> {
    const ref = useRef<T | null>(null);

    useEffect(() => {
        const root = ref.current;
        if (!root) {
            return;
        }
        // Batch entrance pertama menutup jendela anti-flash —
        // termasuk bila batch ini no-op karena reduced-motion /
        // WAAPI tidak ada: keputusan muatan awal sudah diambil,
        // mount berikutnya adalah konten segar.
        endAntiFlashIfSpaNavigation();
        scheduleEndAntiFlash();
        if (prefersReducedMotion() || typeof root.animate !== 'function') {
            return;
        }
        const marked = [...root.querySelectorAll<HTMLElement>('[data-enter]')];
        const targets = (marked.length > 0 ? marked : [root]).filter((el) => !alreadySeen(el));
        const animations: Animation[] = [];
        targets.forEach((el, index) => {
            const scaled = el.getAttribute('data-enter') === 'scale';
            animations.push(
                el.animate(
                    [
                        {
                            opacity: 0,
                            transform: scaled ? 'translateY(28px) scale(0.96)' : 'translateY(22px)',
                        },
                        { opacity: 1, transform: 'none' },
                    ],
                    {
                        duration: scaled ? 700 : 550,
                        delay: index * 90 + (scaled ? 150 : 0),
                        easing: EASE,
                        // Backwards fill menahan keadaan awal selama
                        // delay stagger; opacity saja, elemen tetap
                        // di urutan Tab dan pohon aksesibilitas.
                        fill: 'backwards',
                    },
                ),
            );
        });
        // Keamanan fokus: bila fokus keyboard mendarat di target yang
        // masih masuk, batalkan animasinya agar ring fokus tidak
        // dilukis di elemen transparan.
        const onFocusIn = (event: FocusEvent) => {
            const target = (event.target as HTMLElement | null)?.closest?.('[data-enter]');
            if (target instanceof HTMLElement) {
                for (const animation of target.getAnimations()) {
                    animation.cancel();
                }
            }
        };
        root.addEventListener('focusin', onFocusIn);
        return () => {
            root.removeEventListener('focusin', onFocusIn);
            for (const animation of animations) {
                animation.cancel();
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);

    return ref;
}

/** Goyangan lembut untuk submit form yang gagal (mis. kredensial salah). */
export function shakeElement(el: HTMLElement | null): void {
    if (!el || prefersReducedMotion() || typeof el.animate !== 'function') {
        return;
    }
    el.animate(
        [
            { transform: 'translateX(0)' },
            { transform: 'translateX(-8px)', offset: 0.18 },
            { transform: 'translateX(8px)', offset: 0.42 },
            { transform: 'translateX(-5px)', offset: 0.63 },
            { transform: 'translateX(5px)', offset: 0.84 },
            { transform: 'translateX(0)' },
        ],
        { duration: 340, easing: 'ease-in-out' },
    );
}

/** Float tak berujung yang lembut untuk chip dekoratif (mengembalikan cleanup). */
export function floatLoop(el: HTMLElement | null, distance = 6, duration = 3.2): () => void {
    if (!el || prefersReducedMotion() || typeof el.animate !== 'function') {
        return () => {};
    }
    const animation = el.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-distance}px)` }], {
        duration: duration * 1000,
        easing: 'ease-in-out',
        direction: 'alternate',
        iterations: Infinity,
    });
    return () => animation.cancel();
}

/** Drift Ken Burns sangat lambat untuk foto brand (mengembalikan cleanup). */
export function kenBurns(el: HTMLElement | null, duration = 14): () => void {
    if (!el || prefersReducedMotion() || typeof el.animate !== 'function') {
        return () => {};
    }
    const animation = el.animate(
        [{ transform: 'scale(1.02) translateX(-1%)' }, { transform: 'scale(1.12) translateX(1%)' }],
        {
            duration: duration * 1000,
            easing: 'ease-in-out',
            direction: 'alternate',
            iterations: Infinity,
        },
    );
    return () => animation.cancel();
}
