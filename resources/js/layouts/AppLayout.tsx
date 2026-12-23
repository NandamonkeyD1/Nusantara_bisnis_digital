import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { BreadcrumbItem, Breadcrumbs } from '@astryxdesign/core/Breadcrumbs';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { SideNav, SideNavHeading, SideNavItem } from '@astryxdesign/core/SideNav';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TopNav, TopNavHeading } from '@astryxdesign/core/TopNav';
import { ArrowRightOnRectangleIcon, BellIcon, GlobeAltIcon } from '@heroicons/react/24/outline';
import BrandLogo from '../components/BrandLogo';
import ThemeModeToggle from '../components/ThemeModeToggle';
import { groupIcon, groupOfKey, groupsFromMenus, navIcon, navSelectedIcon, selectedMenuKey } from '../lib/nav';
import { usePageTransition } from '../lib/motion';
import { preloadFeedback } from '../lib/toast';
import type { MenuNavItem, SharedProps } from '../types';

const roleLabels: Record<string, string> = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    umkm: 'Admin Tenant',
};

const OPEN_GROUPS_KEY = 'bnd.nav.openGroups';

function loadOpenGroups(): string[] | null {
    try {
        const raw = window.localStorage.getItem(OPEN_GROUPS_KEY);
        return raw ? (JSON.parse(raw) as string[]) : null;
    } catch {
        return null;
    }
}

export default function AppLayout({ title, children }: { title: string; children: ReactNode }) {
    const page = usePage<SharedProps>();
    const { props, url } = page;
    const user = props.auth.user;
    const contentRef = usePageTransition<HTMLDivElement>(url);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [railCollapsed, setRailCollapsed] = useState(false);
    const [openGroups, setOpenGroups] = useState<string[] | null>(null);

    const menus = useMemo(() => props.menus ?? [], [props.menus]);
    const groups = useMemo(() => groupsFromMenus(menus), [menus]);
    const activeKey = selectedMenuKey(menus, url);
    const activeGroup = groupOfKey(groups, activeKey);

    // Grup terbuka: pilihan pengguna (persist) digabung grup aktif agar
    // halaman saat ini selalu terlihat. Diinisialisasi client-only.
    useEffect(() => {
        setOpenGroups((current) => {
            const base = current ?? loadOpenGroups() ?? groups.map((group) => group.title);
            const next = new Set(base);
            if (activeGroup) {
                next.add(activeGroup);
            }
            return [...next];
        });
    }, [activeGroup, groups]);

    useEffect(() => {
        if (openGroups) {
            try {
                window.localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(openGroups));
            } catch {
                // Penyimpanan tidak tersedia; abaikan.
            }
        }
    }, [openGroups]);

    // Chunk toast + dialog konfirmasi dimuat malas (diet JS);
    // di permukaan admin keduanya dipakai terus, jadi hangatkan
    // saat idle agar toast/konfirmasi pertama tidak menunggu unduhan.
    useEffect(() => {
        const w = window as Window & {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
            cancelIdleCallback?: (id: number) => void;
        };
        if (w.requestIdleCallback) {
            const id = w.requestIdleCallback(preloadFeedback, { timeout: 2000 });
            return () => w.cancelIdleCallback?.(id);
        }
        const timer = window.setTimeout(preloadFeedback, 500);
        return () => window.clearTimeout(timer);
    }, []);

    // Drawer mobile tertutup setelah navigasi agar fokus kembali bersih.
    useEffect(() => {
        setMobileOpen(false);
    }, [url]);

    if (!user) {
        return <>{children}</>;
    }

    const authUser = user;
    const isSuperAdmin = authUser.role === 'super_admin';
    const notificationsPath = isSuperAdmin ? '/superadmin/notifikasi' : '/app/notifikasi';
    const workspaceLabel = isSuperAdmin ? 'Platform Nusantara Bisnis Digital' : (authUser.company_name ?? 'Website Saya');

    function countFor(menu: MenuNavItem): number {
        if (menu.key.endsWith('notifications')) {
            return authUser.notifications_unread;
        }
        if (menu.key === 'app.messages') {
            return authUser.messages_unread;
        }
        if (menu.key === 'superadmin.invoices') {
            return authUser.invoices_waiting;
        }
        return 0;
    }

    function renderLeaf(menu: MenuNavItem) {
        const count = countFor(menu);
        return (
            <SideNavItem
                key={menu.key}
                label={menu.label}
                icon={navIcon(menu)}
                selectedIcon={navSelectedIcon(menu)}
                href={menu.path}
                as={Link}
                isSelected={menu.key === activeKey}
                endContent={count > 0 ? <Badge label={String(count)} variant="error" /> : undefined}
            />
        );
    }

    const sideNav = (
        <SideNav
            collapsible={{
                hasButton: true,
                buttonLabel: 'Ciutkan navigasi',
                isCollapsed: railCollapsed,
                onCollapsedChange: setRailCollapsed,
            }}
            resizable={{ defaultWidth: 280, minWidth: 240, maxWidth: 360, autoSaveId: 'bnd-sidenav' }}
            header={
                <SideNavHeading
                    heading={workspaceLabel}
                    subheading={roleLabels[user.role] ?? user.role}
                    headingHref={user.home_path}
                    as={Link}
                />
            }
            footer={
                railCollapsed ? (
                    <HStack gap={2} padding={2} hAlign="center">
                        <Avatar name={user.name} size={36} shape="rounded" tooltip={user.name} />
                    </HStack>
                ) : (
                    <VStack gap={3} padding={4}>
                        <HStack gap={3} vAlign="center">
                            <Avatar name={user.name} size={36} shape="rounded" tooltip={false} />
                            <VStack gap={0} className="min-w-0">
                                <Text type="body" weight="semibold" display="block" maxLines={1}>
                                    {user.name}
                                </Text>
                                <Text type="supporting" color="secondary" display="block" maxLines={1}>
                                    {roleLabels[user.role] ?? user.role}
                                </Text>
                            </VStack>
                        </HStack>
                        {user.subscription_label && (
                            <Badge
                                label={`Langganan: ${user.subscription_label}`}
                                variant={
                                    user.subscription_state === 'active' || user.subscription_state === 'trial'
                                        ? 'success'
                                        : 'warning'
                                }
                            />
                        )}
                    </VStack>
                )
            }
            footerIcons={
                <IconButton
                    label="Keluar"
                    icon={<Icon icon={ArrowRightOnRectangleIcon} />}
                    variant="ghost"
                    tooltip="Keluar"
                    onClick={() => router.post('/logout')}
                />
            }
        >
            {groups.map((group) => {
                if (group.items.length === 1) {
                    return renderLeaf(group.items[0]);
                }
                const isOpen = openGroups ? openGroups.includes(group.title) : true;
                return (
                    <SideNavItem
                        key={group.title}
                        label={group.title}
                        icon={groupIcon(group.title)}
                        collapsible={{
                            isCollapsed: !isOpen,
                            onCollapsedChange: (collapsed) =>
                                setOpenGroups((current) => {
                                    const base = new Set(current ?? groups.map((item) => item.title));
                                    if (collapsed) {
                                        base.delete(group.title);
                                    } else {
                                        base.add(group.title);
                                    }
                                    return [...base];
                                }),
                        }}
                    >
                        {group.items.map((menu) => renderLeaf(menu))}
                    </SideNavItem>
                );
            })}
            {!isSuperAdmin && (
                <SideNavItem
                    label={user.website_label}
                    icon={GlobeAltIcon}
                    href={user.website_href}
                    as={Link}
                    isSelected={false}
                />
            )}
        </SideNav>
    );

    const topNav = (
        <TopNav
            label="Navigasi aplikasi"
            heading={
                <TopNavHeading
                    logo={<BrandLogo compact />}
                    headingHref={user.home_path}
                    as={Link}
                />
            }
            startContent={
                /* Breadcrumb disembunyikan di bawah md: ruang topnav ponsel
                   diprioritaskan untuk logo + aksi kanan. */
                <span className="hidden md:block">
                    <Breadcrumbs variant="supporting" label="Jejak halaman">
                        <BreadcrumbItem href={user.home_path} as={Link}>
                            Dashboard
                        </BreadcrumbItem>
                        <BreadcrumbItem isCurrent>{title}</BreadcrumbItem>
                    </Breadcrumbs>
                </span>
            }
            endContent={
                <HStack gap={2} vAlign="center">
                    <ThemeModeToggle />
                    {user.notifications_unread > 0 && (
                        /* Pill jumlah hanya di sm+; di ponsel cukup titik
                           merah pada lonceng agar logo tidak terjepit. */
                        <span className="hidden sm:inline-flex">
                            <Badge label={`${user.notifications_unread} baru`} variant="error" />
                        </span>
                    )}
                    <span className="relative inline-flex">
                        <IconButton
                            label="Notifikasi"
                            icon={<Icon icon={BellIcon} />}
                            variant="ghost"
                            tooltip="Notifikasi"
                            href={notificationsPath}
                            as={Link}
                        />
                        {user.notifications_unread > 0 && (
                            <span
                                aria-hidden="true"
                                className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-(--color-error) ring-2 ring-surface sm:hidden"
                            />
                        )}
                    </span>
                    <Link href="/profile" aria-label="Pengaturan akun" className="bnd-touch-link">
                        <Avatar name={user.name} size={40} shape="rounded" tooltip={false} />
                    </Link>
                </HStack>
            }
        />
    );

    const subscriptionBanner =
        user.subscription_state && user.subscription_state !== 'active' && user.subscription_state !== 'trial' ? (
            <Banner
                status="warning"
                title={`Status langganan: ${user.subscription_label ?? ''}`}
                description="Editor konten dibatasi sampai pembayaran terverifikasi. Buka menu Langganan & Tagihan untuk memperpanjang."
                isDismissable={false}
            />
        ) : null;

    // Penegakan verifikasi email bertahap: banner persisten selama email
    // tenant belum terverifikasi, dengan jalan langsung ke verifikasi.
    const verificationBanner =
        !isSuperAdmin && user.email_verification_required && !user.email_verified ? (
            <Banner
                status="warning"
                title="Verifikasi email Anda"
                description={
                    user.email_delivery_configured
                        ? `Kami mengirim link verifikasi ke ${user.email}. Anda tetap bisa menyiapkan konten, tetapi mempublikasikan website dan checkout menunggu email terverifikasi.`
                        : `Layanan email kami sedang belum aktif, jadi link verifikasi ke ${user.email} belum bisa terkirim. Anda tetap bisa menyiapkan konten; mempublikasikan website dan checkout menunggu verifikasi email aktif. Hubungi admin bila perlu dibantu.`
                }
                isDismissable={false}
                endContent={
                    user.email_delivery_configured ? (
                        <HStack gap={2} vAlign="center" wrap="wrap">
                            <Button
                                label="Kirim Ulang Email"
                                size="sm"
                                variant="secondary"
                                onClick={() => router.post('/email/verification-notification')}
                            />
                            <Button label="Buka Halaman Verifikasi" size="sm" variant="primary" href="/verify-email" />
                        </HStack>
                    ) : undefined
                }
            />
        ) : null;

    const banners =
        verificationBanner || subscriptionBanner ? (
            <VStack gap={0}>
                {verificationBanner}
                {subscriptionBanner}
            </VStack>
        ) : undefined;

    return (
        <AppShell
            sideNav={sideNav}
            topNav={topNav}
            banner={banners}
            mobileNav={{ breakpoint: 'md', isOpen: mobileOpen, onOpenChange: setMobileOpen }}
            contentPadding={0}
            height="fill"
        >
            <VStack gap={6} padding={6} className="mx-auto w-full max-w-7xl">
                <div ref={contentRef} className="w-full">
                    <VStack gap={6}>{children}</VStack>
                </div>
            </VStack>
            <VStack gap={1} paddingInline={6} paddingBlock={5} className="mx-auto w-full max-w-7xl">
                <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
                    <Text type="supporting" color="secondary">
                        Nusantara Bisnis Digital oleh Solvia.Nova
                    </Text>
                    <Button label="Keluar" size="sm" variant="ghost" onClick={() => router.post('/logout')} />
                </HStack>
            </VStack>
        </AppShell>
    );
}
