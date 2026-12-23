import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { loadScrollTrigger, prefersReducedMotion } from '../../lib/motion';
import type { BndDemoContent, BndTemplate } from '../../types';
import TemplateMock, { PlainMock } from './TemplateMock';

type Gsap = typeof import('gsap').default;

/** Park position: the after-hero content is anchored right of 36%, so
 * the resting divider at 34% never splits a glyph. */
const PARK = 34;
/** Parkir ponsel: sisi Sesudah butuh ruang baca di 390px. */
const parkPos = () => (typeof window !== 'undefined' && window.innerWidth < 640 ? 22 : PARK);

/**
 * Before/After Hero Divider: tampilan polos ("Sebelum") dan tampilan
 * template BND ("Sesudah") bertumpuk; pembagi vertikal digeser dengan
 * drag (mouse/sentuh) atau tombol panah keyboard untuk mengungkap sisi
 * satunya. Lapisan atas dipotong dengan clip-path — hanya transform
 * visual, tanpa layout thrash. Mengganti template (state bersama)
 * memudarkan lapisan Sesudah masuk dan mengembalikan pembagi ke posisi
 * parkir — tetapi hanya selama pengunjung belum pernah menggesernya;
 * sekali pengunjung menggeser (drag/keyboard), posisinya milik
 * pengunjung dan pergantian template tidak lagi menggeser pembagi.
 *
 * Setiap varian Sesudah dirender bertumpuk dalam satu sel grid
 * (seperti panggung hero): tinggi slider adalah varian tertinggi dan
 * tidak pernah bergeser saat template berganti, karena tiga bahasa
 * desain mock tingginya berbeda-beda.
 */
export default function BeforeAfterDivider({
    templates,
    demo,
    activeIndex,
    sizerDemo,
}: {
    templates: BndTemplate[];
    demo: BndDemoContent;
    activeIndex: number;
    /** Demo asli sebagai pengukur tak terlihat (jury11): slider
     * tidak menyusut saat konten terpersonalisasi lebih pendek. */
    sizerDemo?: BndDemoContent;
}) {
    const template = templates[activeIndex] ?? templates[0];
    const [pos, setPos] = useState(PARK);
    const rootRef = useRef<HTMLDivElement | null>(null);
    const draggingRef = useRef(false);
    // Sekali true, tetap true selama mount ini: posisi pembagi milik
    // pengunjung dan tidak ditarik kembali ke parkir oleh pergantian
    // template (tinjauan m2 — flag tidak lagi direset per pergantian).
    const interactedRef = useRef(false);
    const posRef = useRef(PARK);
    const firstTemplateRef = useRef(true);
    const hintTweenRef = useRef<ReturnType<Gsap['timeline']> | undefined>(undefined);

    // Jury12: parkir ponsel 22% (bukan 34%) agar sisi Sesudah punya
    // ruang baca penuh di 390px; desktop tetap 34%. Ditetapkan
    // sesudah mount (SSR 34) — hanya clip/transform, nol layout
    // shift, dan hanya selama pengunjung belum menggeser.
    useEffect(() => {
        if (window.innerWidth < 640 && !interactedRef.current) {
            applyPos(22);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const applyPos = (value: number) => {
        posRef.current = value;
        setPos(value);
    };

    const updateFromClientX = (clientX: number) => {
        const el = rootRef.current;
        if (!el) {
            return;
        }
        const rect = el.getBoundingClientRect();
        const pct = ((clientX - rect.left) / rect.width) * 100;
        applyPos(Math.min(96, Math.max(4, pct)));
    };

    // Petunjuk gerak sekali saat masuk viewport: pembagi bergeser halus
    // lalu kembali ke parkir, agar pengunjung tahu elemen ini bisa digeser.
    useEffect(() => {
        const el = rootRef.current;
        if (!el || prefersReducedMotion()) {
            return;
        }
        let cancelled = false;
        let tween: ReturnType<Gsap['timeline']> | undefined;
        // GSAP dimuat malas (gerbang idle bersama di lib/motion) agar
        // tidak menahan cat pertama halaman.
        loadScrollTrigger()
            .then((loaded) => {
                if (cancelled || !loaded) {
                    return;
                }
                const g = loaded.gsap;
                const state = { v: parkPos() };
                tween = g.timeline({
                    scrollTrigger: { trigger: el, start: 'top 75%', once: true },
                    onUpdate: () => {
                        if (!interactedRef.current) {
                            applyPos(state.v);
                        }
                    },
                });
                tween
                    .to(state, { v: 52, duration: 0.7, ease: 'power2.inOut' })
                    .to(state, { v: parkPos(), duration: 0.7, ease: 'power2.inOut' });
                hintTweenRef.current = tween;
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
            tween?.scrollTrigger?.kill();
            tween?.kill();
            if (hintTweenRef.current === tween) {
                hintTweenRef.current = undefined;
            }
        };
    }, []);

    // Template berganti: lapisan Sesudah yang baru aktif memudar masuk
    // (transisi .bnd-after-layer). Pembagi hanya ditarik ke parkir selama pengunjung belum
    // pernah menggesernya; setelah interaksi pertama posisinya tidak
    // disentuh lagi. Petunjuk gerak dimatikan di sini agar tween hint
    // dan tween parkir tidak pernah menulis posisi bersamaan.
    useEffect(() => {
        if (firstTemplateRef.current) {
            firstTemplateRef.current = false;
            return;
        }
        hintTweenRef.current?.scrollTrigger?.kill();
        hintTweenRef.current?.kill();
        hintTweenRef.current = undefined;
        if (interactedRef.current) {
            return;
        }
        if (prefersReducedMotion()) {
            applyPos(parkPos());
            return;
        }
        let cancelled = false;
        let tween: ReturnType<Gsap['to']> | undefined;
        loadScrollTrigger()
            .then((loaded) => {
                if (cancelled || !loaded) {
                    return;
                }
                const g = loaded.gsap;
                const state = { v: posRef.current };
                tween = g.to(state, {
                    v: parkPos(),
                    duration: 0.4,
                    ease: 'power3.out',
                    overwrite: true,
                    onUpdate: () => {
                        if (!interactedRef.current) {
                            applyPos(state.v);
                        }
                    },
                });
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
            tween?.kill();
        };
    }, [template.id]);

    return (
        <div
            ref={rootRef}
            data-testid="before-after"
            data-template={template.slug}
            className="relative touch-pan-y select-none overflow-hidden rounded-2xl shadow-(--shadow-med) [container-type:inline-size]"
            // Posisi pembagi hidup di var --pos (angka 0–100): garis dan
            // pegangan bergerak lewat transform (cqw), lapisan Sesudah
            // lewat clip-path — tanpa animasi left/layout (temuan CLS).
            style={{ '--pos': pos } as CSSProperties}
            onPointerDown={(event) => {
                interactedRef.current = true;
                draggingRef.current = true;
                (event.currentTarget as HTMLDivElement).setPointerCapture(event.pointerId);
                updateFromClientX(event.clientX);
            }}
            onPointerMove={(event) => {
                if (draggingRef.current) {
                    updateFromClientX(event.clientX);
                }
            }}
            onPointerUp={() => {
                draggingRef.current = false;
            }}
            onPointerCancel={() => {
                draggingRef.current = false;
            }}
        >
            <div className="grid">
                {sizerDemo && sizerDemo !== demo
                    ? templates.map((candidate) => (
                          <div
                              key={`sizer-${candidate.id}`}
                              className="invisible pointer-events-none col-start-1 row-start-1"
                              aria-hidden="true"
                              inert
                          >
                              <TemplateMock template={candidate} demo={sizerDemo} heroZone="right" />
                          </div>
                      ))
                    : null}
                {/* Lapisan dasar: Sebelum (polos) */}
                <div className="col-start-1 row-start-1">
                    <PlainMock demo={demo} />
                </div>
                {/* Lapisan atas: Sesudah (template), terpotong di kanan
                    pembagi. Semua varian bertumpuk; yang aktif memudar
                    masuk (transisi .bnd-after-layer), sisanya tak
                    terlihat + inert. */}
                {templates.map((candidate, index) => {
                    const isActive = index === activeIndex;
                    return (
                        <div
                            key={candidate.id}
                            className="bnd-after-layer col-start-1 row-start-1"
                            data-active={isActive ? 'true' : 'false'}
                            data-after-template={candidate.slug}
                            style={{
                                clipPath: 'inset(0 0 0 calc(var(--pos) * 1%))',
                                opacity: isActive ? 1 : 0,
                                transform: isActive ? 'translateY(0)' : 'translateY(8px)',
                                visibility: isActive ? 'visible' : 'hidden',
                                pointerEvents: isActive ? undefined : 'none',
                            }}
                            aria-hidden="true"
                            inert={!isActive}
                        >
                            <TemplateMock template={candidate} demo={demo} heroZone="right" />
                        </div>
                    );
                })}
            </div>

            <p className="sr-only">
                {`Perbandingan tampilan website polos (Sebelum) dan tampilan dengan template ${template?.name ?? ''} (Sesudah). Geser pembagi untuk mengungkap sisi Sesudah.`}
            </p>

            {/* Label sisi */}
            <span
                data-testid="slider-label-sebelum"
                className="pointer-events-none absolute left-3 top-12 z-10 rounded-full bg-surface px-3 py-1 shadow-(--shadow-med) ring-2 ring-line-strong"
            >
                <Text type="supporting" weight="semibold">
                    Sebelum
                </Text>
            </span>
            <span
                data-testid="slider-label-sesudah"
                className="pointer-events-none absolute right-3 top-12 z-10 rounded-full bg-surface px-3 py-1 shadow-(--shadow-med) ring-2 ring-line-strong"
            >
                <Text type="supporting" weight="semibold">
                    Sesudah
                </Text>
            </span>

            {/* Pembagi + pegangan: transform dari --pos (cqw = % lebar
                kontainer slider), terpusat dengan -50% lebar elemen. */}
            <div
                className="absolute inset-y-0 left-0 z-20 w-0.5 bg-accent"
                style={{ transform: 'translateX(calc(var(--pos) * 1cqw - 50%))' }}
                aria-hidden="true"
            />
            <div
                role="slider"
                tabIndex={0}
                aria-label="Geser pembagi sebelum dan sesudah"
                aria-valuemin={4}
                aria-valuemax={96}
                aria-valuenow={Math.round(pos)}
                aria-valuetext={`${Math.round(pos)} persen — sisi Sesudah menampilkan template ${template?.name ?? ''}`}
                data-testid="before-after-handle"
                className="bnd-slider-handle absolute left-0 top-1/2 z-30 flex h-11 w-11 cursor-ew-resize items-center justify-center rounded-full bg-accent text-on-accent shadow-(--shadow-med) outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                style={{ transform: 'translate(calc(var(--pos) * 1cqw - 50%), -50%) scale(var(--handle-scale, 1))' }}
                onKeyDown={(event) => {
                    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                        event.preventDefault();
                        interactedRef.current = true;
                        applyPos(Math.min(96, Math.max(4, posRef.current + (event.key === 'ArrowRight' ? 4 : -4))));
                    } else if (event.key === 'Home' || event.key === 'End') {
                        event.preventDefault();
                        interactedRef.current = true;
                        applyPos(event.key === 'Home' ? 4 : 96);
                    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
                        event.preventDefault();
                        interactedRef.current = true;
                        applyPos(Math.min(96, Math.max(4, posRef.current + (event.key === 'PageUp' ? 10 : -10))));
                    }
                }}
            >
                <Icon icon={ChevronLeftIcon} size="sm" color="inherit" />
                <Icon icon={ChevronRightIcon} size="sm" color="inherit" className="-ml-2" />
            </div>

            <span className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-surface px-3 py-1 shadow-(--shadow-low) ring-1 ring-line">
                <Text type="supporting" color="secondary">
                    Geser untuk membandingkan
                </Text>
            </span>
        </div>
    );
}
