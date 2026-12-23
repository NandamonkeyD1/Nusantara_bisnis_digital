import {
    BellIcon,
    BriefcaseIcon,
    BuildingStorefrontIcon,
    CalendarDaysIcon,
    ChartBarIcon,
    ChatBubbleLeftRightIcon,
    Cog6ToothIcon,
    CubeIcon,
    DocumentTextIcon,
    EyeIcon,
    FolderIcon,
    GlobeAltIcon,
    HomeIcon,
    ListBulletIcon,
    MagnifyingGlassIcon,
    NewspaperIcon,
    PaintBrushIcon,
    PhotoIcon,
    PuzzlePieceIcon,
    ReceiptPercentIcon,
    RectangleStackIcon,
    SparklesIcon,
    Squares2X2Icon,
    StarIcon,
    UserCircleIcon,
    UserGroupIcon,
    UsersIcon,
    WrenchScrewdriverIcon,
} from '@heroicons/react/24/outline';
import {
    BellIcon as BellSolidIcon,
    BriefcaseIcon as BriefcaseSolidIcon,
    BuildingStorefrontIcon as BuildingStorefrontSolidIcon,
    CalendarDaysIcon as CalendarDaysSolidIcon,
    ChartBarIcon as ChartBarSolidIcon,
    ChatBubbleLeftRightIcon as ChatBubbleLeftRightSolidIcon,
    Cog6ToothIcon as Cog6ToothSolidIcon,
    CubeIcon as CubeSolidIcon,
    DocumentTextIcon as DocumentTextSolidIcon,
    EyeIcon as EyeSolidIcon,
    FolderIcon as FolderSolidIcon,
    GlobeAltIcon as GlobeAltSolidIcon,
    HomeIcon as HomeSolidIcon,
    ListBulletIcon as ListBulletSolidIcon,
    MagnifyingGlassIcon as MagnifyingGlassSolidIcon,
    NewspaperIcon as NewspaperSolidIcon,
    PaintBrushIcon as PaintBrushSolidIcon,
    PhotoIcon as PhotoSolidIcon,
    PuzzlePieceIcon as PuzzlePieceSolidIcon,
    ReceiptPercentIcon as ReceiptPercentSolidIcon,
    RectangleStackIcon as RectangleStackSolidIcon,
    SparklesIcon as SparklesSolidIcon,
    Squares2X2Icon as Squares2X2SolidIcon,
    StarIcon as StarSolidIcon,
    UserCircleIcon as UserCircleSolidIcon,
    UserGroupIcon as UserGroupSolidIcon,
    UsersIcon as UsersSolidIcon,
    WrenchScrewdriverIcon as WrenchScrewdriverSolidIcon,
} from '@heroicons/react/24/solid';
import type { ComponentType, SVGProps } from 'react';
import type { MenuNavItem } from '../types';

export type NavIcon = ComponentType<SVGProps<SVGSVGElement>>;

const OUTLINE_ICONS: Record<string, NavIcon> = {
    home: HomeIcon,
    building: BuildingStorefrontIcon,
    palette: PaintBrushIcon,
    search: MagnifyingGlassIcon,
    globe: GlobeAltIcon,
    eye: EyeIcon,
    pages: DocumentTextIcon,
    briefcase: WrenchScrewdriverIcon,
    cube: CubeIcon,
    folder: FolderIcon,
    photo: PhotoIcon,
    star: StarIcon,
    document: NewspaperIcon,
    chat: ChatBubbleLeftRightIcon,
    receipt: ReceiptPercentIcon,
    sparkles: SparklesIcon,
    bell: BellIcon,
    chart: ChartBarIcon,
    users: UsersIcon,
    puzzle: PuzzlePieceIcon,
    templates: RectangleStackIcon,
    services: BriefcaseIcon,
    user: UserCircleIcon,
    'user-group': UserGroupIcon,
    cog: Cog6ToothIcon,
    menu: ListBulletIcon,
    grid: Squares2X2Icon,
    calendar: CalendarDaysIcon,
};

const SOLID_ICONS: Record<string, NavIcon> = {
    home: HomeSolidIcon,
    building: BuildingStorefrontSolidIcon,
    palette: PaintBrushSolidIcon,
    search: MagnifyingGlassSolidIcon,
    globe: GlobeAltSolidIcon,
    eye: EyeSolidIcon,
    pages: DocumentTextSolidIcon,
    briefcase: WrenchScrewdriverSolidIcon,
    cube: CubeSolidIcon,
    folder: FolderSolidIcon,
    photo: PhotoSolidIcon,
    star: StarSolidIcon,
    document: NewspaperSolidIcon,
    chat: ChatBubbleLeftRightSolidIcon,
    receipt: ReceiptPercentSolidIcon,
    sparkles: SparklesSolidIcon,
    bell: BellSolidIcon,
    chart: ChartBarSolidIcon,
    users: UsersSolidIcon,
    puzzle: PuzzlePieceSolidIcon,
    templates: RectangleStackSolidIcon,
    services: BriefcaseSolidIcon,
    user: UserCircleSolidIcon,
    'user-group': UserGroupSolidIcon,
    cog: Cog6ToothSolidIcon,
    menu: ListBulletSolidIcon,
    grid: Squares2X2SolidIcon,
    calendar: CalendarDaysSolidIcon,
};

const KEY_ICON_FALLBACK: Record<string, string> = {
    'app.dashboard': 'home',
    'app.profile': 'building',
    'app.appearance': 'palette',
    'app.seo': 'search',
    'app.domain': 'globe',
    'app.preview': 'eye',
    'app.pages': 'pages',
    'app.services': 'briefcase',
    'app.products': 'cube',
    'app.portfolios': 'folder',
    'app.galleries': 'photo',
    'app.testimonials': 'star',
    'app.articles': 'document',
    'app.messages': 'chat',
    'app.seminar': 'calendar',
    'app.billing': 'receipt',
    'app.services_pro': 'sparkles',
    'app.notifications': 'bell',
    'superadmin.dashboard': 'home',
    'superadmin.reports': 'chart',
    'superadmin.tenants': 'building',
    'superadmin.invoices': 'receipt',
    'superadmin.packages': 'cube',
    'superadmin.addons': 'puzzle',
    'superadmin.templates': 'palette',
    'superadmin.services': 'services',
    'superadmin.notifications': 'bell',
    'superadmin.users': 'users',
    'superadmin.settings': 'cog',
    'superadmin.menus': 'menu',
    'account.profile': 'user',
};

const GROUP_ICONS: Record<string, string> = {
    Ringkasan: 'chart',
    Website: 'globe',
    Konten: 'folder',
    Pelanggan: 'chat',
    Langganan: 'receipt',
    Akun: 'user',
    'Pelanggan & Transaksi': 'users',
    'Katalog Platform': 'cube',
    Sistem: 'cog',
    Menu: 'menu',
};

export const NAV_ICON_OPTIONS: { value: string; label: string }[] = [
    { value: 'home', label: 'Beranda' },
    { value: 'building', label: 'Perusahaan / Toko' },
    { value: 'palette', label: 'Tampilan / Template' },
    { value: 'search', label: 'SEO / Pencarian' },
    { value: 'globe', label: 'Domain / Website' },
    { value: 'eye', label: 'Pratinjau' },
    { value: 'pages', label: 'Halaman' },
    { value: 'briefcase', label: 'Layanan' },
    { value: 'cube', label: 'Produk / Paket' },
    { value: 'folder', label: 'Portofolio / Folder' },
    { value: 'photo', label: 'Galeri / Foto' },
    { value: 'star', label: 'Testimoni / Bintang' },
    { value: 'document', label: 'Artikel / Dokumen' },
    { value: 'chat', label: 'Pesan' },
    { value: 'receipt', label: 'Invoice / Tagihan' },
    { value: 'sparkles', label: 'Layanan Premium' },
    { value: 'bell', label: 'Notifikasi' },
    { value: 'chart', label: 'Laporan / Grafik' },
    { value: 'users', label: 'Users' },
    { value: 'puzzle', label: 'Add-on' },
    { value: 'templates', label: 'Template' },
    { value: 'services', label: 'Layanan Profesional' },
    { value: 'user', label: 'Akun' },
    { value: 'user-group', label: 'Grup Pengguna' },
    { value: 'cog', label: 'Pengaturan' },
    { value: 'menu', label: 'Menu' },
    { value: 'grid', label: 'Umum' },
    { value: 'calendar', label: 'Seminar / Jadwal' },
];

export function navIcon(menu: MenuNavItem): NavIcon {
    const name = menu.icon ?? KEY_ICON_FALLBACK[menu.key] ?? 'grid';
    return OUTLINE_ICONS[name] ?? Squares2X2Icon;
}

export function navSelectedIcon(menu: MenuNavItem): NavIcon {
    const name = menu.icon ?? KEY_ICON_FALLBACK[menu.key] ?? 'grid';
    return SOLID_ICONS[name] ?? Squares2X2SolidIcon;
}

export function groupIcon(group: string): NavIcon {
    return OUTLINE_ICONS[GROUP_ICONS[group] ?? 'grid'] ?? Squares2X2Icon;
}

export type NavGroup = {
    title: string;
    items: MenuNavItem[];
};

export function groupsFromMenus(menus: MenuNavItem[]): NavGroup[] {
    const groups: NavGroup[] = [];
    for (const menu of menus) {
        const title = menu.group_label ?? 'Menu';
        let group = groups.find((candidate) => candidate.title === title);
        if (!group) {
            group = { title, items: [] };
            groups.push(group);
        }
        group.items.push(menu);
    }
    return groups;
}

export function selectedMenuKey(menus: MenuNavItem[], url: string): string | null {
    const path = url.split('?')[0];
    let best: MenuNavItem | null = null;
    for (const menu of menus) {
        if (path === menu.path || path.startsWith(`${menu.path}/`)) {
            if (!best || menu.path.length > best.path.length) {
                best = menu;
            }
        }
    }
    return best?.key ?? null;
}

export function groupOfKey(groups: NavGroup[], key: string | null): string | null {
    if (!key) {
        return null;
    }
    return groups.find((group) => group.items.some((item) => item.key === key))?.title ?? null;
}
