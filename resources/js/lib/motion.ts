import { useEffect, useRef, type RefObject } from 'react';

/**
 * Motion helpers (GSAP) for BND.
 *
 * Rules: 200–600ms, soft easing, no layout shift, no pop-in of objects,
 * everything non-essential stops under prefers-reduced-motion. GSAP is
 * lazy-loaded (dynamic import, cached) so it stays out of the initial
 * bundle and never delays first paint. Anti-flash rule (initial
 * document load only): an element already inside the viewport when
 * GSAP finishes loading AND the page has been alive for more than
 * 250ms is left in its final state — the visitor has already seen it,
 * so a from-tween would only flash. The rule switches off after the
 * first entrance/reveal batch has run (or the first SPA navigation),
 * because content mounted later is fresh and must animate. Below-fold
 * elements animate exactly as before.
 */

type Gsap = typeof import('gsap').default;
type ScrollTriggerType = typeof import('gsap/ScrollTrigger').ScrollTrigger;
type LoadedGsap = { gsap: Gsap };
type LoadedScrollTrigger = { gsap: Gsap; ScrollTrigger: ScrollTriggerType };

let gsapPromise: Promise<LoadedGsap | null> | null = null;
let scrollTriggerPromise: Promise<LoadedScrollTrigger | null> | null = null;

/**
 * First GSAP load waits for an idle moment after `load`: the chunk
 * (~45KB gz) and its parse otherwise compete with the render-blocking
 * CSS and the SSR first paint on throttled CPUs (jury6: element
 * render delay is the dominant LCP subpart). Effects are
 * enhancement-only — content is server-rendered visible — and the
 * anti-flash rule already skips entrances for elements seen before
 * GSAP arrives, so deferring only removes main-thread contention
 * from the LCP window. A hard cap keeps effects from starving on a
 * busy page; later loads (SPA navigations) resolve immediately.
 */
let gsapGate: Promise<void> | null = null;

function waitForIdle(): Promise<void> {
    if (!gsapGate) {
        gsapGate = new Promise<void>((resolve) => {
            let done = false;
            const finish = () => {
                if (!done) {
                    done = true;
                    resolve();
                }
            };
            const schedule = () => {
                const w = window as Window & {
                    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
                };
                if (w.requestIdleCallback) {
                    w.requestIdleCallback(finish, { timeout: 1200 });
                } else {
                    window.setTimeout(finish, 0);
                }
            };
            if (document.readyState === 'complete') {
                schedule();
            } else {
                window.addEventListener('load', schedule, { once: true });
            }
            window.setTimeout(finish, 2500);
        });
    }
    return gsapGate;
}

/**
 * Resolves to null when the GSAP chunk fails to load: callers treat
 * null as "no animation" and the cached promise is dropped so the
 * next call retries instead of reusing a rejected promise.
 *
 * GSAP core and ScrollTrigger load separately (JS diet): entrance,
 * page-transition, accordion and float callers never fetch the
 * ScrollTrigger chunk (~17KB gzip); only scroll-reveal, count-up,
 * the before/after hint and the exploded pin ask for it via
 * loadScrollTrigger(). On public pages ScrollTrigger stays
 * idle-loaded (not IO-gated): the exploded view's pin spacer and
 * the content-visibility release in PublicLayout both depend on
 * triggers being measured against settled layout at idle, and
 * gating pin setup on intersection would insert pin geometry
 * mid-scroll — the exact layout-shift/anchor-drift class the
 * anchor watcher in app.tsx already has to repair.
 */
export function loadGsap(): Promise<LoadedGsap | null> {
    if (!gsapPromise) {
        gsapPromise = waitForIdle()
            .then(() => import('gsap'))
            .then((gsapModule) => ({ gsap: gsapModule.default }))
            .catch(() => {
                gsapPromise = null;
                return null;
            });
    }
    return gsapPromise;
}

export function loadScrollTrigger(): Promise<LoadedScrollTrigger | null> {
    if (!scrollTriggerPromise) {
        scrollTriggerPromise = waitForIdle()
            .then(() => Promise.all([import('gsap'), import('gsap/ScrollTrigger')]))
            .then(([gsapModule, stModule]) => {
                gsapModule.default.registerPlugin(stModule.ScrollTrigger);
                return { gsap: gsapModule.default, ScrollTrigger: stModule.ScrollTrigger };
            })
            .catch(() => {
                scrollTriggerPromise = null;
                return null;
            });
    }
    return scrollTriggerPromise;
}

/** Anti-flash applies to the initial document load only. */
let antiFlashActive = true;

function endAntiFlash(): void {
    antiFlashActive = false;
}

/**
 * Ends the anti-flash window after the current microtask flush, so
 * sibling batches from the same initial mount still see it active.
 */
function scheduleEndAntiFlash(): void {
    if (antiFlashActive) {
        setTimeout(endAntiFlash, 0);
    }
}

/** Re-measure ScrollTrigger positions after layout settles (CV reveal). */
export function refreshScrollTriggers(): void {
    // Never force the ScrollTrigger chunk to load just to refresh:
    // triggers created later measure fresh layout anyway. Only an
    // already-requested load gets its positions re-measured (the
    // content-visibility release in PublicLayout).
    scrollTriggerPromise?.then((loaded) => loaded?.ScrollTrigger.refresh());
}

export function prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const EASE = 'power3.out';

/** True when the element is on screen and the initial paint already showed it. */
function alreadySeen(el: Element): boolean {
    if (!antiFlashActive || typeof window === 'undefined' || performance.now() <= 250) {
        return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < window.innerHeight;
}

/**
 * Entrance stagger for direct `[data-enter]` descendants (or the element
 * itself when none are marked). Runs once on mount / when deps change.
 * Elements marked `data-enter="scale"` (hero mockups, brand panels)
 * rise with a gentle scale instead of a plain fade-up, so the hero
 * reads as choreographed: chips → title lines → copy → CTAs → stats.
 */
export function useEntrance<T extends HTMLElement>(deps: unknown[] = []): RefObject<T | null> {
    const ref = useRef<T | null>(null);

    useEffect(() => {
        const root = ref.current;
        if (!root || prefersReducedMotion()) {
            return;
        }
        let cancelled = false;
        let ctx: ReturnType<Gsap['context']> | undefined;
        loadGsap().then((loaded) => {
            scheduleEndAntiFlash();
            if (cancelled || !loaded) {
                return;
            }
            const g = loaded.gsap;
            ctx = g.context(() => {
                const targets = [...root.querySelectorAll('[data-enter]')].filter((el) => !alreadySeen(el));
                if (targets.length > 0) {
                    const plain = targets.filter((el) => el.getAttribute('data-enter') !== 'scale');
                    const scaled = targets.filter((el) => el.getAttribute('data-enter') === 'scale');
                    // Opacity only — never autoAlpha/visibility: a
                    // visibility:hidden pre-state would drop focusable
                    // descendants out of the tab order and the a11y tree
                    // (REG-A11Y-1 F1). Opacity keeps them reachable.
                    if (plain.length > 0) {
                        g.from(plain, {
                            y: 22,
                            opacity: 0,
                            duration: 0.55,
                            ease: EASE,
                            stagger: 0.09,
                            clearProps: 'transform,opacity',
                        });
                    }
                    if (scaled.length > 0) {
                        g.from(scaled, {
                            y: 28,
                            scale: 0.96,
                            opacity: 0,
                            duration: 0.7,
                            ease: EASE,
                            delay: 0.15,
                            stagger: 0.1,
                            clearProps: 'transform,opacity',
                        });
                    }
                } else if (root.querySelectorAll('[data-enter]').length === 0 && !alreadySeen(root)) {
                    g.from(root, {
                        y: 14,
                        opacity: 0,
                        duration: 0.4,
                        ease: EASE,
                        clearProps: 'transform,opacity',
                    });
                }
            }, root);
        });
        // Focus safety: if keyboard focus lands inside a still-
        // entering target, kill its tween and clear props so the
        // focus ring is never painted on a transparent element.
        const onFocusIn = (event: FocusEvent) => {
            const target = (event.target as HTMLElement | null)?.closest?.('[data-enter]');
            if (target instanceof HTMLElement) {
                ctx?.data?.gsap?.killTweensOf?.(target);
                target.style.removeProperty('opacity');
                target.style.removeProperty('transform');
            }
        };
        root.addEventListener('focusin', onFocusIn);
        return () => {
            cancelled = true;
            root.removeEventListener('focusin', onFocusIn);
            ctx?.revert();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);

    return ref;
}

/**
 * Scroll-reveal for `[data-reveal]` descendants: fade-up once when the
 * element enters the viewport. `[data-reveal-group]` children stagger;
 * `[data-reveal-line]` accent rules grow from the left.
 *
 * Fail-visible (patch 18 Dec 2026, jury13 full-page capture showed a
 * ~1,000px empty region): content is visible by default and the
 * pre-state is applied ONLY after IntersectionObserver confirms the
 * element is still below the fold but approaching it ("arming").
 * The previous GSAP `from()` + ScrollTrigger setup applied
 * `opacity: 0` to every below-fold target at idle-load time
 * (immediateRender), so anything that never scrolled through the
 * trigger — full-page capture, print, find-in-page, anchor jump,
 * fast scroll past before GSAP loaded — rendered blank sections.
 * Now: SSR / no-JS / no-IntersectionObserver / reduced-motion /
 * print all show complete content; an element already in or above
 * the viewport when first observed is never hidden; an armed
 * element that arrives deep in the viewport (jump, capture resize,
 * fast scroll) snaps visible instead of tweening from invisible.
 */
export function useScrollReveal<T extends HTMLElement>(deps: unknown[] = []): RefObject<T | null> {
    const ref = useRef<T | null>(null);

    useEffect(() => {
        const root = ref.current;
        if (!root || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
            return;
        }
        let cancelled = false;
        let teardown: (() => void) | undefined;
        loadScrollTrigger().then((loaded) => {
            scheduleEndAntiFlash();
            if (cancelled || !loaded) {
                return;
            }
            const g = loaded.gsap;

            type Unit = {
                trigger: Element;
                els: Element[];
                from: Record<string, unknown>;
                to: Record<string, unknown>;
                state: 'pending' | 'armed' | 'done';
            };
            const units: Unit[] = [];
            // Opacity only — never autoAlpha/visibility: a
            // visibility:hidden pre-state would drop focusable
            // descendants out of the tab order and the accessibility
            // tree (REG-A11Y-1 F1). With opacity the controls stay
            // tabbable; the focusin safety below snaps a pending
            // reveal to its final state the moment focus enters it,
            // so the focus ring is never invisible.
            for (const el of g.utils.toArray<HTMLElement>('[data-reveal]', root)) {
                units.push({
                    trigger: el,
                    els: [el],
                    from: { y: 28, opacity: 0 },
                    to: { y: 0, opacity: 1, duration: 0.7 },
                    state: 'pending',
                });
            }
            for (const group of g.utils.toArray<HTMLElement>('[data-reveal-group]', root)) {
                units.push({
                    trigger: group,
                    els: [...group.children],
                    from: { y: 26, opacity: 0 },
                    to: { y: 0, opacity: 1, duration: 0.65, stagger: 0.1 },
                    state: 'pending',
                });
            }
            for (const line of g.utils.toArray<HTMLElement>('[data-reveal-line]', root)) {
                units.push({
                    trigger: line,
                    els: [line],
                    from: { scaleX: 0, transformOrigin: 'left center' },
                    to: { scaleX: 1, duration: 0.8, delay: 0.15 },
                    state: 'pending',
                });
            }
            const byTrigger = new Map<Element, Unit>(units.map((unit) => [unit.trigger, unit]));

            const snapVisible = (unit: Unit) => {
                if (unit.state === 'done') {
                    return;
                }
                unit.state = 'done';
                approachObserver.unobserve(unit.trigger);
                playObserver.unobserve(unit.trigger);
                for (const el of unit.els) {
                    g.killTweensOf(el);
                }
                g.set(unit.els, { clearProps: 'transform,opacity,visibility' });
            };

            // Play zone: trigger top crosses 88% of the viewport
            // (the old ScrollTrigger 'top 85-88%' line). Arriving
            // already deep in the viewport means a jump/capture/fast
            // scroll, not a gradual entry — snap, never tween from
            // invisible over content the visitor is looking at.
            const playObserver = new IntersectionObserver(
                (entries) => {
                    for (const entry of entries) {
                        const unit = byTrigger.get(entry.target);
                        if (!unit || unit.state !== 'armed' || !entry.isIntersecting) {
                            continue;
                        }
                        if (entry.boundingClientRect.top < window.innerHeight * 0.55) {
                            snapVisible(unit);
                            continue;
                        }
                        unit.state = 'done';
                        playObserver.unobserve(unit.trigger);
                        g.to(unit.els, {
                            ...unit.to,
                            ease: EASE,
                            clearProps: 'transform,opacity',
                        });
                    }
                },
                { rootMargin: '0px 0px -12% 0px' },
            );

            // Approach zone: within half a viewport below the fold.
            // Arm (apply the pre-state) only while the trigger is
            // still entirely below the fold; anything already in or
            // above the viewport stays visible and is done.
            const approachObserver = new IntersectionObserver(
                (entries) => {
                    for (const entry of entries) {
                        const unit = byTrigger.get(entry.target);
                        if (!unit || unit.state !== 'pending' || !entry.isIntersecting) {
                            continue;
                        }
                        if (entry.boundingClientRect.top >= window.innerHeight) {
                            unit.state = 'armed';
                            approachObserver.unobserve(unit.trigger);
                            g.set(unit.els, unit.from);
                            playObserver.observe(unit.trigger);
                        } else {
                            snapVisible(unit);
                        }
                    }
                },
                { rootMargin: '0px 0px 50% 0px' },
            );
            for (const unit of units) {
                approachObserver.observe(unit.trigger);
            }

            const onFocusIn = (event: FocusEvent) => {
                const target = event.target as Element | null;
                if (!target || !root.contains(target)) {
                    return;
                }
                for (const unit of units) {
                    if (unit.state !== 'done' && unit.trigger.contains(target)) {
                        snapVisible(unit);
                    }
                }
            };
            root.addEventListener('focusin', onFocusIn);

            // Print and full-page capture must show complete content:
            // snap everything armed (pending units are already
            // visible) before printing, and when the viewport height
            // suddenly balloons (capture/print-preview resize).
            const snapArmed = () => {
                for (const unit of units) {
                    if (unit.state === 'armed') {
                        snapVisible(unit);
                    }
                }
            };
            window.addEventListener('beforeprint', snapArmed);
            let lastInnerHeight = window.innerHeight;
            const onResize = () => {
                if (window.innerHeight > lastInnerHeight * 1.4) {
                    snapArmed();
                }
                lastInnerHeight = window.innerHeight;
            };
            window.addEventListener('resize', onResize);

            // content-visibility sections (.bnd-cv) render with
            // estimated heights until they approach the viewport;
            // exploded-pin trigger positions measured against
            // estimates drift once real layout lands. Refresh
            // ScrollTrigger the first time each CV section becomes
            // relevant so pin triggers re-measure truth.
            let cleanupCv: (() => void) | undefined;
            const cvSections = g.utils.toArray<HTMLElement>('.bnd-cv', root);
            if (cvSections.length > 0) {
                let refreshTimer = 0;
                const io = new IntersectionObserver(
                    (entries) => {
                        if (entries.some((entry) => entry.isIntersecting)) {
                            window.clearTimeout(refreshTimer);
                            refreshTimer = window.setTimeout(() => loaded.ScrollTrigger.refresh(), 60);
                        }
                    },
                    { rootMargin: '100% 0px' },
                );
                cvSections.forEach((section) => io.observe(section));
                cleanupCv = () => {
                    window.clearTimeout(refreshTimer);
                    io.disconnect();
                };
            }

            teardown = () => {
                approachObserver.disconnect();
                playObserver.disconnect();
                root.removeEventListener('focusin', onFocusIn);
                window.removeEventListener('beforeprint', snapArmed);
                window.removeEventListener('resize', onResize);
                cleanupCv?.();
                for (const unit of units) {
                    for (const el of unit.els) {
                        g.killTweensOf(el);
                    }
                    g.set(unit.els, { clearProps: 'transform,opacity,visibility' });
                }
            };
        });
        return () => {
            cancelled = true;
            teardown?.();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);

    return ref;
}

/**
 * Page transition: fade + slight rise of the wrapped content whenever the
 * Inertia URL changes. Attach the returned ref to the main content wrapper.
 * The anti-flash rule applies on the first mount only; later navigations
 * render fresh content, so the transition always plays there.
 */
export function usePageTransition<T extends HTMLElement>(url: string): RefObject<T | null> {
    const ref = useRef<T | null>(null);
    const first = useRef(true);

    useEffect(() => {
        const root = ref.current;
        if (!root || prefersReducedMotion()) {
            return;
        }
        const isFirst = first.current;
        first.current = false;
        if (!isFirst) {
            // SPA navigation mounts fresh content: anti-flash no longer applies.
            endAntiFlash();
        }
        let cancelled = false;
        let ctx: ReturnType<Gsap['context']> | undefined;
        loadGsap().then((loaded) => {
            if (cancelled || !loaded || (isFirst && alreadySeen(root))) {
                return;
            }
            const g = loaded.gsap;
            ctx = g.context(() => {
                // Opacity only: visibility:hidden on the main wrapper
                // would drop focus to <body> mid-transition.
                g.fromTo(
                    root,
                    { opacity: 0, y: isFirst ? 10 : 8 },
                    { opacity: 1, y: 0, duration: 0.3, ease: EASE, clearProps: 'transform,opacity' },
                );
            }, root);
        });
        return () => {
            cancelled = true;
            ctx?.revert();
        };
    }, [url]);

    return ref;
}

/** Gentle shake for failed form submissions (e.g. wrong credentials). */
export function shakeElement(el: HTMLElement | null): void {
    if (!el || prefersReducedMotion()) {
        return;
    }
    loadGsap().then((loaded) => {
        if (!loaded) {
            return;
        }
        const g = loaded.gsap;
        g.fromTo(
            el,
            { x: 0 },
            {
                keyframes: [
                    { x: -8, duration: 0.06 },
                    { x: 8, duration: 0.08 },
                    { x: -5, duration: 0.07 },
                    { x: 5, duration: 0.07 },
                    { x: 0, duration: 0.06 },
                ],
                ease: 'power1.inOut',
                clearProps: 'transform',
            },
        );
    });
}

/** Slow infinite float for decorative chips (returns cleanup). */
export function floatLoop(el: HTMLElement | null, distance = 6, duration = 3.2): () => void {
    if (!el || prefersReducedMotion()) {
        return () => {};
    }
    let cancelled = false;
    let tween: ReturnType<Gsap['to']> | undefined;
    let g: Gsap | undefined;
    loadGsap().then((loaded) => {
        if (cancelled || !loaded) {
            return;
        }
        const gsap = loaded.gsap;
        g = gsap;
        tween = gsap.to(el, {
            y: -distance,
            duration,
            ease: 'sine.inOut',
            yoyo: true,
            repeat: -1,
        });
    });
    return () => {
        cancelled = true;
        tween?.kill();
        g?.set(el, { clearProps: 'transform' });
    };
}

/** Very slow Ken Burns drift for brand photos (returns cleanup). */
export function kenBurns(el: HTMLElement | null, duration = 14): () => void {
    if (!el || prefersReducedMotion()) {
        return () => {};
    }
    let cancelled = false;
    let tween: ReturnType<Gsap['fromTo']> | undefined;
    let g: Gsap | undefined;
    loadGsap().then((loaded) => {
        if (cancelled || !loaded) {
            return;
        }
        const gsap = loaded.gsap;
        g = gsap;
        tween = gsap.fromTo(
            el,
            { scale: 1.02, xPercent: -1 },
            { scale: 1.12, xPercent: 1, duration, ease: 'sine.inOut', yoyo: true, repeat: -1 },
        );
    });
    return () => {
        cancelled = true;
        tween?.kill();
        g?.set(el, { clearProps: 'transform' });
    };
}

/**
 * Count-up number that starts when the element scrolls into view.
 * Renders the final value immediately when reduced motion is preferred.
 */
export function useCountUp(
    end: number,
    options: { duration?: number; format?: (value: number) => string } = {},
): RefObject<HTMLElement | null> {
    const ref = useRef<HTMLElement | null>(null);
    const { duration = 1.3, format = (value: number) => String(Math.round(value)) } = options;

    useEffect(() => {
        const el = ref.current;
        if (!el) {
            return;
        }
        if (prefersReducedMotion()) {
            el.textContent = format(end);
            return;
        }
        let cancelled = false;
        let tween: ReturnType<Gsap['to']> | undefined;
        loadScrollTrigger().then((loaded) => {
            if (cancelled || !loaded) {
                return;
            }
            const g = loaded.gsap;
            if (alreadySeen(el)) {
                el.textContent = format(end);
                return;
            }
            const state = { value: 0 };
            tween = g.to(state, {
                value: end,
                duration,
                ease: 'power2.out',
                onUpdate: () => {
                    el.textContent = format(state.value);
                },
                scrollTrigger: {
                    trigger: el,
                    start: 'top 92%',
                    once: true,
                },
            });
        });
        return () => {
            cancelled = true;
            tween?.scrollTrigger?.kill();
            tween?.kill();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [end]);

    return ref;
}
