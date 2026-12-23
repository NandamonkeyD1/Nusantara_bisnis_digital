import { Link } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { CheckIcon, ChevronDownIcon } from '@heroicons/react/24/outline';
import { useEffect, useRef, useState } from 'react';

import { loadGsap, prefersReducedMotion } from '../../lib/motion';
import type { BndDemoContent, BndTemplate } from '../../types';
import TemplateMock, { darkenForWhiteText, mockPalette } from './TemplateMock';

/**
 * Image Accordion untuk galeri template (terkontrol oleh state bersama
 * di Home): panel aktif melebar menampilkan mockup + nama + deskripsi,
 * panel lain menyempit menjadi pratinjau mini hidup (bukan balok warna).
 * Desktop: hover atau klik mengaktifkan panel. Mobile: tap
 * mengaktifkan. Lebar/tinggi panel dianimasikan dengan flexGrow (GSAP).
 * Hover menyinkronkan seluruh halaman tetapi tidak menghentikan
 * auto-cycle hero; klik/keyboard adalah pilihan sadar (manual=true).
 */
export default function TemplateAccordion({
    templates,
    demo,
    activeIndex,
    onSelect,
    inclusionLabels,
}: {
    templates: BndTemplate[];
    demo: BndDemoContent;
    activeIndex: number;
    onSelect: (index: number, manual: boolean) => void;
    /** template.id → "Termasuk di paket …", derived from package data. */
    inclusionLabels: Map<number, string>;
}) {
    const active = activeIndex;
    const panelRefs = useRef<(HTMLDivElement | null)[]>([]);
    const firstRender = useRef(true);
    // Aktivasi lewat keyboard (Enter/Space) memindahkan fokus ke CTA
    // panel aktif; aktivasi mouse/hover tidak menyentuh fokus.
    const focusCtaOnActivate = useRef(false);
    // Pengumuman SR untuk aktivasi manual (klik/keyboard): tombol
    // panel hilang saat aktif, jadi tanpa live region pengguna SR
    // tidak tahu panel mana yang terbuka. Hover tidak mengumumkan.
    const [announcement, setAnnouncement] = useState('');

    useEffect(() => {
        const panels = panelRefs.current.filter((el): el is HTMLDivElement => el !== null);
        if (panels.length === 0) {
            return;
        }
        // Nilai flexGrow saat ini dibaca sebelum apa pun ditimpa, agar
        // tween GSAP menganimasikan dari posisi panel yang sebenarnya
        // (termasuk di tengah tween sebelumnya).
        const previous = panels.map((panel) => {
            const inline = Number.parseFloat(panel.style.flexGrow);
            if (!Number.isNaN(inline)) {
                return inline;
            }
            const computed = Number.parseFloat(getComputedStyle(panel).flexGrow);
            return Number.isNaN(computed) ? 1 : computed;
        });
        const applyTargets = () => {
            panels.forEach((panel, index) => {
                panel.style.flexGrow = String(index === active ? 6 : 1);
            });
        };
        // Jalur sinkron HANYA untuk reduced-motion, render pertama, dan
        // kegagalan muat GSAP (di catch di bawah). Menyetel target lebih
        // dulu lalu membiarkan fromTo melompat balik ke nilai lama
        // menimbulkan snap satu frame sebelum chunk GSAP tiba; pada
        // jalur animasi, fromTo memiliki flexGrow dari nilai saat ini.
        if (prefersReducedMotion() || firstRender.current) {
            firstRender.current = false;
            applyTargets();
            return;
        }
        let cancelled = false;
        loadGsap()
            .then((loaded) => {
                if (cancelled || !loaded) {
                    applyTargets();
                    return;
                }
                const gsap = loaded.gsap;
                panels.forEach((panel, index) => {
                    gsap.fromTo(
                        panel,
                        { flexGrow: previous[index] },
                        {
                            flexGrow: index === active ? 6 : 1,
                            duration: 0.6,
                            ease: 'power3.inOut',
                            overwrite: 'auto',
                        },
                    );
                });
            })
            .catch(() => {
                // Chunk gagal dimuat: panel tetap berakhir di 6/1.
                if (!cancelled) {
                    applyTargets();
                }
            });
        return () => {
            cancelled = true;
        };
    }, [active]);

    useEffect(() => {
        if (!focusCtaOnActivate.current) {
            return;
        }
        focusCtaOnActivate.current = false;
        panelRefs.current[active]?.querySelector<HTMLElement>('a[href="/register"]')?.focus();
    }, [active]);

    const activateOnHover = (index: number) => {
        if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
            onSelect(index, false);
        }
    };

    return (
        <div data-testid="template-accordion" className="flex h-[920px] flex-col gap-3 lg:h-[620px] lg:flex-row">
            <p className="sr-only" role="status" aria-live="polite">
                {announcement}
            </p>
            {templates.map((template, index) => {
                const isActive = index === active;
                const inclusion = inclusionLabels.get(template.id);
                return (
                    <div
                        key={template.id}
                        ref={(el) => {
                            panelRefs.current[index] = el;
                        }}
                        role="group"
                        aria-label={`Template ${template.name}`}
                        id={`panel-template-${index}`}
                        data-testid={`accordion-panel-${index}`}
                        data-active={isActive ? 'true' : 'false'}
                        data-template={template.slug}
                        className="relative min-h-0 min-w-0 overflow-hidden rounded-3xl border border-line transition-colors duration-500 motion-reduce:transition-none"
                        style={{
                            flexGrow: index === 0 ? 6 : 1,
                            flexBasis: 0,
                            // Darkened ground (not the raw primary): the
                            // panel name is white text on this color, and
                            // raw primaries fail AA (Corporate #1877F2 =
                            // 4.23:1, a yellow seed = 1.43:1).
                            backgroundColor: isActive ? undefined : darkenForWhiteText(template.default_primary_color),
                        }}
                        onMouseEnter={() => activateOnHover(index)}
                        onClick={() => {
                            setAnnouncement(`Template ${template.name} ditampilkan.`);
                            onSelect(index, true);
                        }}
                    >
                        {isActive ? (
                            <VStack gap={4} padding={5} className="h-full overflow-hidden bg-surface">
                                <HStack gap={3} vAlign="center" wrap="wrap">
                                    <Text type="large" weight="bold" display="block">
                                        {template.name}
                                    </Text>
                                    <Badge label={template.tier_label} variant="blue" />
                                    <HStack gap={2} vAlign="center">
                                        <span
                                            className="h-5 w-5 rounded-full border border-line"
                                            style={{ backgroundColor: template.default_primary_color }}
                                        />
                                        <span
                                            className="h-5 w-5 rounded-full border border-line"
                                            style={{ backgroundColor: template.default_secondary_color }}
                                        />
                                        <Text type="supporting" color="secondary">
                                            Warna bawaan
                                        </Text>
                                    </HStack>
                                </HStack>
                                {/* Di ponsel mockup dirender sebagai miniatur
                                    (zoom) agar seluruh panel aktif muat tanpa
                                    terpotong; desktop ukuran penuh. */}
                                <div className="mx-auto w-full max-w-xl [zoom:0.66] lg:[zoom:1]">
                                    <TemplateMock template={template} demo={demo} compact />
                                </div>
                                <VStack gap={2}>
                                    {[
                                        ...(inclusion ? [inclusion] : []),
                                        'Responsif di ponsel, tablet, dan desktop',
                                        'Tombol WhatsApp & Google Maps siap pakai',
                                    ].map((item) => (
                                        <HStack key={item} gap={2} vAlign="start">
                                            <Icon icon={CheckIcon} size="sm" color="accent" />
                                            <Text type="body">{item}</Text>
                                        </HStack>
                                    ))}
                                </VStack>
                                <HStack gap={4} vAlign="center" wrap="wrap" hAlign="between" className="mt-auto">
                                    {template.description ? (
                                        <Text type="body" color="secondary" display="block" className="max-w-md">
                                            {template.description}
                                        </Text>
                                    ) : (
                                        <span />
                                    )}
                                    <Button
                                        label="Mulai dengan Template Ini"
                                        variant="primary"
                                        href="/register"
                                        as={Link}
                                        className="bnd-cta"
                                    />
                                </HStack>
                            </VStack>
                        ) : (
                            <button
                                type="button"
                                aria-expanded={false}
                                aria-controls={`panel-template-${index}`}
                                // Tanpa aria-label: nama aksesibel diambil
                                // dari teks terlihat (nama template + chip
                                // tingkatan) agar label-in-name terpenuhi
                                // (label-content-name-mismatch).
                                // Ring inset dua nada: outline bawaan
                                // terpotong overflow-hidden panel induk
                                // sehingga fokus tak terlihat (REG-A11Y-1
                                // F3); putih terbaca di tanah warna
                                // template, pita aksen di pratinjau terang.
                                className="bnd-accordion-btn relative flex h-full w-full flex-col text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-on-accent focus-visible:shadow-[inset_0_0_0_3px_var(--color-on-accent),inset_0_0_0_7px_var(--color-accent),inset_0_0_0_10px_color-mix(in_srgb,var(--color-accent)_45%,#000)]"
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' || event.key === ' ') {
                                        focusCtaOnActivate.current = true;
                                    }
                                }}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    setAnnouncement(`Template ${template.name} ditampilkan.`);
                                    onSelect(index, true);
                                }}
                            >
                                {/* Pratinjau mini hidup: chrome browser +
                                    pita hero + judul terlihat, terpotong
                                    tepi panel. Murni visual (aria-hidden);
                                    tombol sudah menamai templatenya. */}
                                <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0 block overflow-hidden"
                                >
                                    <span className="block w-[716px] [zoom:0.5] lg:w-[380px] lg:[zoom:0.8]">
                                        <TemplateMock template={template} demo={demo} compact />
                                    </span>
                                    {/* Scrim bawah ke warna template agar
                                        nama + chip terbaca di dua tema;
                                        mencapai warna penuh sebelum baris
                                        nama agar teks pratinjau tidak
                                        bertabrakan dengannya. */}
                                    <span
                                        className="absolute inset-0 block"
                                        style={{
                                            // Same darkened ground as the panel
                                            // background, so the white panel
                                            // name clears AA 4.5:1 at the
                                            // gradient's solid stops.
                                            background: `linear-gradient(to bottom, transparent 38%, ${darkenForWhiteText(template.default_primary_color)} 72%)`,
                                        }}
                                    />
                                </span>
                                <span aria-hidden="true" className="bnd-accordion-ring pointer-events-none absolute inset-0 z-20 rounded-3xl" />
                                <span className="relative z-10 mt-auto flex w-full items-center justify-between gap-2 px-5 py-3 lg:flex-1 lg:flex-col lg:justify-end lg:gap-3 lg:py-6">
                                    {/* Nama putih di atas tanah solid warna
                                        template yang digelapkan: jaminan
                                        kontras tidak bergantung pada panjang
                                        nama (nama vertikal panjang tidak
                                        boleh naik ke zona gradasi tembus). */}
                                    <Text
                                        type="label"
                                        weight="bold"
                                        color="inherit"
                                        className="text-on-accent rounded-md px-1.5 py-2 lg:[writing-mode:vertical-rl]"
                                        style={{ backgroundColor: darkenForWhiteText(template.default_primary_color) }}
                                    >
                                        {template.name}
                                    </Text>
                                    <span className="text-on-accent lg:hidden">
                                        <Icon icon={ChevronDownIcon} size="sm" color="inherit" />
                                    </span>
                                    <span className="hidden rounded-full bg-on-accent px-2.5 py-0.5 lg:block">
                                        <Text
                                            type="supporting"
                                            weight="semibold"
                                            color="inherit"
                                            // Digerapkan ke hitam agar teks semibold di atas
                                            // chip putih lolos AA 4.5:1 untuk setiap warna
                                            // template (warna mentah #1877F2 = 4.23:1).
                                            style={{ color: mockPalette(template).primaryDark }}
                                        >
                                            {template.tier_label}
                                        </Text>
                                    </span>
                                </span>
                            </button>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
