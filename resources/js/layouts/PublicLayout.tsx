import { Link, usePage } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { Link as AstryxLink } from '@astryxdesign/core/Link';
import { Section } from '@astryxdesign/core/Section';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TopNav, TopNavItem } from '@astryxdesign/core/TopNav';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import BrandLogo from '../components/BrandLogo';
import ThemeModeToggle from '../components/ThemeModeToggle';
import { prefersReducedMotion, refreshScrollTriggers, usePageTransition } from '../lib/motion';
import type { SharedProps } from '../types';

export { default as BrandLogo } from '../components/BrandLogo';

const NAV_ITEMS = [
    { label: 'Beranda', href: '/', match: (url: string) => url === '/' },
    { label: 'Fitur', href: '/#fitur', match: (_url: string) => false },
    { label: 'Template', href: '/#template', match: (_url: string) => false },
    { label: 'Harga', href: '/harga', match: (url: string) => url.startsWith('/harga') },
    { label: 'FAQ', href: '/#faq', match: (_url: string) => false },
];

function Header() {
    const page = usePage<SharedProps>();
    const user = page.props.auth.user;
    const url = page.url.split('?')[0];
    const [mobileOpen, setMobileOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const mobileMenuRef = useRef<HTMLElement | null>(null);
    const mobileToggleRef = useRef<HTMLButtonElement | null>(null);

    // Escape menutup menu mobile dan mengembalikan fokus ke tombolnya
    // (REG-A11Y-1 F4) — tanpa ini pengguna keyboard terdampar di menu
    // yang tidak bisa ditutup selain Tab berkeliling.
    useEffect(() => {
        if (!mobileOpen) {
            return;
        }
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setMobileOpen(false);
                mobileToggleRef.current?.focus();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [mobileOpen]);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 8);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    // Menu mobile masuk dengan geser-turun halus, bukan muncul kasar.
    // GSAP dimuat malas agar tidak menahan cat pertama halaman.
    useEffect(() => {
        if (!mobileOpen || !mobileMenuRef.current || prefersReducedMotion()) {
            return;
        }
        let cancelled = false;
        let tween: ReturnType<(typeof import('gsap').default)['from']> | undefined;
        import('gsap').then(({ default: gsap }) => {
            if (cancelled || !mobileMenuRef.current) {
                return;
            }
            tween = gsap.from(mobileMenuRef.current, {
                y: -10,
                autoAlpha: 0,
                duration: 0.28,
                ease: 'power3.out',
                clearProps: 'transform,opacity,visibility',
            });
        }).catch(() => undefined);
        return () => {
            cancelled = true;
            tween?.kill();
        };
    }, [mobileOpen]);

    const authActions = user ? (
        <Button label="Dashboard" variant="primary" href={user.home_path} as={Link} />
    ) : (
        <HStack gap={2} vAlign="center">
            <Button label="Masuk" variant="ghost" href="/login" as={Link} />
            <Button label="Mulai Gratis" variant="primary" href="/register" as={Link} className="bnd-cta" />
        </HStack>
    );

    return (
        <header
            className={`sticky top-0 z-50 border-b border-line bg-surface/95 backdrop-blur-md transition-shadow duration-300 motion-reduce:transition-none ${scrolled ? 'shadow-(--shadow-med)' : ''}`}
        >
            {/* Skip link di dalam landmark header: hentian Tab pertama
                tanpa melanggar aturan axe `region` (REG-A11Y-1 F2). */}
            <a
                href="#konten"
                className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-accent focus:px-5 focus:py-2.5 focus:font-semibold focus:text-on-accent focus:shadow-(--shadow-med)"
            >
                Lewati ke konten
            </a>
            <Section variant="transparent" padding={0} maxWidth={1280} className="mx-auto w-full px-4 sm:px-6 lg:px-8">
                <TopNav
                    label="Navigasi utama"
                    heading={
                        <Link href="/" className="bnd-touch-link">
                            <span className="sr-only">— Beranda</span>
                            {/* Logo menyusut halus saat halaman digeser. */}
                            <span
                                className={`block transition-transform duration-300 motion-reduce:transition-none ${scrolled ? 'scale-95' : 'scale-100'}`}
                            >
                                {/* Compact: wordmark disembunyikan di bawah
                                    560px agar header ponsel tetap satu baris
                                    (logo + toggle tema + hamburger). */}
                                <BrandLogo compact />
                            </span>
                        </Link>
                    }
                    startContent={
                        // Nav penuh baru tampil di lg; di tablet (768) header
                        // satu baris dengan hamburger agar tidak jadi dua baris.
                        <span className="hidden lg:contents">
                            {NAV_ITEMS.map((item) => (
                                <TopNavItem
                                    key={item.href}
                                    label={item.label}
                                    href={item.href}
                                    as={Link}
                                    isSelected={item.match(url)}
                                />
                            ))}
                        </span>
                    }
                    endContent={
                        <HStack gap={2} vAlign="center">
                            <ThemeModeToggle />
                            <span className="hidden sm:contents">{authActions}</span>
                            <span className="lg:hidden">
                                <Button
                                    ref={mobileToggleRef}
                                    label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
                                    variant="ghost"
                                    isIconOnly
                                    icon={<Icon icon={mobileOpen ? 'close' : 'menu'} />}
                                    aria-expanded={mobileOpen}
                                    aria-controls="menu-mobile"
                                    onClick={() => setMobileOpen((open) => !open)}
                                />
                            </span>
                        </HStack>
                    }
                />
            </Section>

            {mobileOpen && (
                <Section variant="transparent" padding={0} className="border-t border-line lg:hidden" id="menu-mobile">
                    <span ref={mobileMenuRef} className="block">
                    <VStack gap={1} padding={4}>
                        {NAV_ITEMS.map((item) => (
                            <Button
                                key={item.href}
                                label={item.label}
                                variant={item.match(url) ? 'secondary' : 'ghost'}
                                href={item.href}
                                as={Link}
                                onClick={() => setMobileOpen(false)}
                            />
                        ))}
                        <Divider />
                        {user ? (
                            <Button label="Dashboard" variant="primary" href={user.home_path} as={Link} />
                        ) : (
                            <HStack gap={2}>
                                <Button label="Masuk" variant="secondary" href="/login" as={Link} />
                                <Button label="Mulai Gratis" variant="primary" href="/register" as={Link} className="bnd-cta" />
                            </HStack>
                        )}
                    </VStack>
                    </span>
                </Section>
            )}
        </header>
    );
}

function Footer() {
    const year = new Date().getFullYear();

    return (
        <footer className="border-t border-line bg-surface">
            <Section variant="transparent" padding={0} maxWidth={1280} className="mx-auto w-full px-4 py-12 sm:px-6 lg:px-8">
                <VStack gap={8}>
                    {/* minWidth 250: di tablet kolom brand cukup lebar untuk
                        wordmark sehingga tidak menabrak kolom Navigasi. */}
                    <Grid columns={{ minWidth: 250, max: 3 }} gap={6}>
                        <VStack gap={3} className="min-w-0">
                            <BrandLogo />
                            <Text type="body" color="secondary" display="block">
                                Platform website company profile untuk UMKM dan perusahaan Indonesia. Pilih template,
                                isi profil, publikasikan — tanpa coding.
                            </Text>
                        </VStack>
                        <VStack gap={3}>
                            {/* Judul kolom footer bukan heading dokumen:
                                level 4 sesudah h2 section melompati urutan
                                heading (REG-A11Y-1 F7). */}
                            <Text type="body" weight="semibold" display="block">
                                Navigasi
                            </Text>
                            <VStack gap={2}>
                                <AstryxLink href="/" as={Link} type="body">
                                    Beranda
                                </AstryxLink>
                                <AstryxLink href="/#fitur" as={Link} type="body">
                                    Fitur
                                </AstryxLink>
                                <AstryxLink href="/#template" as={Link} type="body">
                                    Template
                                </AstryxLink>
                                <AstryxLink href="/harga" as={Link} type="body">
                                    Harga
                                </AstryxLink>
                                <AstryxLink href="/register" as={Link} type="body">
                                    Mulai Gratis
                                </AstryxLink>
                            </VStack>
                        </VStack>
                        <VStack gap={3}>
                            <Text type="body" weight="semibold" display="block">
                                Perusahaan
                            </Text>
                            <Text type="body" color="secondary" display="block">
                                Nusantara Bisnis Digital
                                <br />
                                oleh Solvia.Nova
                                <br />
                                Indonesia
                            </Text>
                        </VStack>
                    </Grid>
                    <Divider />
                    <HStack gap={3} wrap="wrap" hAlign="between" vAlign="center">
                        <Text type="supporting" color="secondary">
                            © {year} Nusantara Bisnis Digital. Hak Cipta Dilindungi.
                        </Text>
                        <Text type="supporting" color="secondary">
                            Website Company Profile untuk Bisnis Indonesia
                        </Text>
                    </HStack>
                </VStack>
            </Section>
        </footer>
    );
}

export default function PublicLayout({ children }: { children: ReactNode }) {
    const page = usePage<SharedProps>();
    const mainRef = usePageTransition<HTMLElement>(page.url);

    // content-visibility (.bnd-cv) menunda layout section bawah
    // lipatan sampai mendekati viewport — bagus untuk LCP, tetapi
    // konten yang dilewati juga absen dari pohon aksesibilitas
    // sampai ter-render, sehingga navigasi SR per-heading/link
    // melewatkannya. Sesudah cat pertama selesai (idle), CV dilepas
    // agar layout + pohon aksesibilitas utuh; Tab pertama juga
    // melepasnya seketika untuk pengguna keyboard.
    useEffect(() => {
        let revealed = false;
        const reveal = () => {
            if (revealed) {
                return;
            }
            revealed = true;
            document.querySelectorAll('.bnd-cv').forEach((el) => el.classList.remove('bnd-cv'));
            requestAnimationFrame(() => refreshScrollTriggers());
        };
        const w = window as Window & {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
            cancelIdleCallback?: (id: number) => void;
        };
        const idleId = w.requestIdleCallback ? w.requestIdleCallback(reveal, { timeout: 3000 }) : undefined;
        const timer = idleId === undefined ? window.setTimeout(reveal, 1200) : undefined;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Tab') {
                reveal();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            if (idleId !== undefined) {
                w.cancelIdleCallback?.(idleId);
            }
            if (timer !== undefined) {
                window.clearTimeout(timer);
            }
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [page.url]);

    return (
        <VStack gap={0} className="min-h-dvh bg-body font-sans text-ink antialiased">
            <Header />
            <main ref={mainRef} id="konten" tabIndex={-1} className="flex-1 outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
                {children}
            </main>
            <Footer />
        </VStack>
    );
}
