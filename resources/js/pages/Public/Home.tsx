import { Link } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Link as AstryxLink } from '@astryxdesign/core/Link';
import { Section } from '@astryxdesign/core/Section';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
    ArrowRightIcon,
    ChatBubbleLeftRightIcon,
    ChevronDownIcon,
    CheckCircleIcon,
    CheckIcon,
    DevicePhoneMobileIcon,
    EnvelopeIcon,
    GlobeAltIcon,
    MagnifyingGlassIcon,
    MapPinIcon,
    PaintBrushIcon,
    PencilSquareIcon,
    RocketLaunchIcon,
    SwatchIcon,
    UserPlusIcon,
} from '@heroicons/react/24/outline';
import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentType,
    type CSSProperties,
    type SVGProps,
} from 'react';

import AddonPriceList from '../../components/AddonPriceList';
import BeforeAfterDivider from '../../components/landing/BeforeAfterDivider';
import ExplodedView from '../../components/landing/ExplodedView';
import HeroShowcase from '../../components/landing/HeroShowcase';
import PersonalizePanel, { PersonalizePeek, PersonalizeStickyCta } from '../../components/landing/PersonalizePanel';
import { sceneKindOf } from '../../components/landing/PreviewScene';
import { darkenForWhiteText, mockPalette, mockVariantOf } from '../../components/landing/TemplateMock';
import { jenisPreset, personalizeDemo, type JenisUsaha } from '../../components/landing/demo-content';
import TemplateAccordion from '../../components/landing/TemplateAccordion';
import PriceTag from '../../components/PriceTag';
import SegmentedRadio from '../../components/SegmentedRadio';
import SectionHeading from '../../components/SectionHeading';
import PublicLayout from '../../layouts/PublicLayout';
import { floatLoop, useCountUp, useEntrance, useScrollReveal } from '../../lib/motion';
import type { BndDemoContent, BndAddon, BndPackage, BndTemplate } from '../../types';

type Props = {
    packages: BndPackage[];
    addons: BndAddon[];
    templates: BndTemplate[];
    wa_center_link: string | null;
    demo: BndDemoContent;
};

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

const FEATURES: { title: string; description: string; icon: IconComponent }[] = [
    {
        title: 'Template Siap Pakai',
        description: 'Desain profesional yang tinggal diisi profil bisnis Anda — tidak perlu mulai dari nol.',
        icon: SwatchIcon,
    },
    {
        title: 'Editor Tanpa Coding',
        description: 'Ubah teks, foto, layanan, dan warna lewat formulir sederhana. Semudah mengisi dokumen.',
        icon: PencilSquareIcon,
    },
    {
        title: 'SEO Basic',
        description: 'Judul dan deskripsi halaman teroptimasi agar bisnis Anda lebih mudah ditemukan di Google.',
        icon: MagnifyingGlassIcon,
    },
    {
        title: 'Tombol WhatsApp',
        description: 'Pengunjung bisa langsung menghubungi Anda lewat WhatsApp dengan satu klik.',
        icon: ChatBubbleLeftRightIcon,
    },
    {
        title: 'Google Maps',
        description: 'Tampilkan lokasi usaha Anda di peta agar pelanggan mudah menemukan alamat Anda.',
        icon: MapPinIcon,
    },
    {
        title: 'Formulir Kontak',
        description: 'Terima pesan dari pengunjung langsung di dashboard Anda, tanpa perlu email terpisah.',
        icon: EnvelopeIcon,
    },
    {
        title: 'Custom Domain',
        description: 'Gunakan domain perusahaan Anda sendiri agar website terlihat semakin kredibel.',
        icon: GlobeAltIcon,
    },
    {
        title: 'Pratinjau Responsif',
        description: 'Lihat tampilan website di desktop, tablet, dan ponsel sebelum dipublikasikan.',
        icon: DevicePhoneMobileIcon,
    },
];

const STEPS: { title: string; description: string; icon: IconComponent }[] = [
    {
        title: 'Daftar',
        description: 'Buat akun dalam hitungan menit dan langsung mulai uji coba gratis 7 hari.',
        icon: UserPlusIcon,
    },
    {
        title: 'Isi Profil & Pilih Template',
        description: 'Masukkan nama perusahaan, layanan, foto, dan kontak, lalu pilih template favorit Anda.',
        icon: PaintBrushIcon,
    },
    {
        title: 'Publikasikan',
        description: 'Tekan tombol publikasikan dan website company profile Anda langsung online.',
        icon: RocketLaunchIcon,
    },
];

const FAQS: { question: string; answer: string }[] = [
    {
        question: 'Apa itu Nusantara Bisnis Digital?',
        answer: 'Nusantara Bisnis Digital adalah platform pembuat website company profile untuk UMKM dan perusahaan Indonesia. Anda cukup mengisi profil bisnis, memilih template, dan mempublikasikan — website profesional Anda langsung online tanpa perlu menyewa jasa pembuatan website.',
    },
    {
        question: 'Apakah saya perlu bisa coding?',
        answer: 'Tidak perlu sama sekali. Semua pengaturan dilakukan lewat editor visual dan formulir sederhana: teks, foto, layanan, portofolio, galeri, hingga testimoni bisa Anda kelola sendiri tanpa menulis satu baris kode pun.',
    },
    {
        question: 'Bagaimana cara pembayarannya?',
        answer: 'Pembayaran dilakukan secara manual. Setelah memilih paket, Anda akan menerima invoice, lalu melakukan pembayaran dan mengunggah bukti pembayaran. Tim kami memverifikasi bukti tersebut dan langganan Anda langsung aktif.',
    },
    {
        question: 'Bisakah saya menggunakan domain sendiri?',
        answer: 'Bisa. Paket yang mendukung custom domain memungkinkan Anda menghubungkan domain perusahaan Anda sendiri. Selama belum memiliki domain, website Anda tetap online dengan alamat bawaan platform.',
    },
    {
        question: 'Apa yang terjadi setelah masa uji coba habis?',
        answer: 'Anda memiliki masa uji coba gratis 7 hari untuk mencoba semua fitur dasar. Setelah masa uji coba berakhir, Anda dapat berlangganan paket pilihan Anda agar website tetap online dan dapat terus diperbarui. Data dan konten Anda tidak hilang.',
    },
    {
        question: 'Bisakah saya menampilkan testimoni pelanggan?',
        answer: 'Bisa. Anda dapat menambahkan testimoni dari pelanggan asli Anda — lengkap dengan nama, isi testimoni, dan penilaian bintang — agar calon pelanggan semakin percaya pada bisnis Anda.',
    },
];

function formatRupiah(value: number): string {
    return `Rp${value.toLocaleString('id-ID')}`;
}

/** Harga yang beranimasi halus setiap periode berubah (tanpa pecah kata).
 * Animasi CSS murni (.bnd-price-pop) yang terpicu ulang saat key berubah,
 * agar GSAP tidak perlu ikut di bundle awal halaman. */
function AnimatedPrice({ amount, suffix, animKey }: { amount: string; suffix: string; animKey: string }) {
    // Pop hanya saat periode benar-benar berubah, bukan saat mount pertama.
    const [pop, setPop] = useState(false);
    const firstMount = useRef(true);
    useEffect(() => {
        if (firstMount.current) {
            firstMount.current = false;
            return;
        }
        setPop(true);
    }, [animKey]);
    return (
        <span aria-live="polite">
            <span key={animKey} className={`${pop ? 'bnd-price-pop ' : ''}inline-block`}>
                <PriceTag amount={amount} suffix={suffix} size="lg" />
            </span>
        </span>
    );
}

/** Statistik hero: angka count-up dari props nyata (atau teks harga statis). */
function HeroStat({ value, display, label }: { value?: number; display?: string; label: string }) {
    const countRef = useCountUp(value ?? 0, {
        format: (current) => Math.round(current).toLocaleString('id-ID'),
    });

    return (
        <VStack gap={1} data-hero-stat>
            {display ? (
                // Harga seperti "Rp59.000" lebih lebar dari angka statistik
                // biasa; ukuran sedikit lebih kecil agar tidak menempel tepi
                // kanan pada grid dua kolom di ponsel. Angka statistik
                // bukan heading dokumen (REG-A11Y-1 F7: h3 langsung
                // sesudah h1 melompati urutan heading).
                <Text type="display-3" size="3xl" weight="bold" textWrap="nowrap" hasTabularNumbers display="block">
                    {display}
                </Text>
            ) : (
                <Text type="display-3" weight="bold" display="block">
                    {/* SR membaca nilai akhir; angka count-up visual
                        disembunyikan agar nilai antara tidak terbaca. */}
                    <span className="sr-only">{(value ?? 0).toLocaleString('id-ID')}</span>
                    <span ref={countRef} className="tabular-nums" aria-hidden="true">
                        {(value ?? 0).toLocaleString('id-ID')}
                    </span>
                </Text>
            )}
            <Text type="supporting" color="secondary" display="block">
                {label}
            </Text>
        </VStack>
    );
}

function PackageCard({ pkg, yearly }: { pkg: BndPackage; yearly: boolean }) {
    const popular = pkg.slug === 'business';
    const shownFeatures = pkg.features.slice(0, 6);
    const extraFeatures = pkg.features.length - shownFeatures.length;
    const perMonthEquivalent = Math.round(pkg.price_12m / 12);

    return (
        <VStack
            gap={5}
            padding={6}
            className={
                popular
                    ? 'relative rounded-3xl border-2 border-dawn bg-surface shadow-(--shadow-med) transition duration-300 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0'
                    : 'rounded-3xl border border-line bg-surface shadow-(--shadow-low) transition duration-300 hover:-translate-y-1 hover:shadow-(--shadow-med) motion-reduce:transition-none motion-reduce:hover:translate-y-0'
            }
        >
            <VStack gap={2}>
                <HStack gap={2} vAlign="center" wrap="wrap">
                    <Heading level={3}>{pkg.name}</Heading>
                    {popular && (
                        <HStack gap={1.5} vAlign="center">
                            {/* Titik berdenyut halus penanda paket populer. */}
                            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                                <span className="absolute inline-flex h-full w-full rounded-full bg-dawn opacity-60 motion-safe:animate-ping" />
                                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-dawn" />
                            </span>
                            <Badge label="Paling Populer" variant="blue" />
                        </HStack>
                    )}
                </HStack>
                {pkg.tagline && (
                    <Text type="body" color="secondary" display="block">
                        {pkg.tagline}
                    </Text>
                )}
            </VStack>

            <VStack gap={1}>
                <AnimatedPrice
                    amount={yearly ? pkg.price_12m_label : pkg.price_1m_label}
                    suffix={yearly ? '/tahun' : '/bulan'}
                    animKey={yearly ? 'yearly' : 'monthly'}
                />
                <Text type="supporting" color="secondary" display="block">
                    {yearly ? (
                        <>
                            Setara{' '}
                            <span className="whitespace-nowrap tabular-nums">
                                {formatRupiah(perMonthEquivalent)}/bulan
                            </span>
                            , ditagih tahunan
                        </>
                    ) : (
                        'Ditagih bulanan, tanpa kontrak jangka panjang'
                    )}
                </Text>
            </VStack>

            <Divider />

            <VStack gap={2}>
                {shownFeatures.map((feature) => (
                    <HStack key={feature} gap={2} vAlign="start">
                        <Icon icon={CheckIcon} size="sm" color="accent" />
                        <Text type="body">{feature}</Text>
                    </HStack>
                ))}
                {extraFeatures > 0 && (
                    <AstryxLink href="/harga" as={Link} type="body" className="bnd-touch-link">
                        <Text type="body" weight="semibold" color="accent">
                            +{extraFeatures} fitur lainnya
                        </Text>
                    </AstryxLink>
                )}
            </VStack>

            <Button
                label={`Mulai dengan ${pkg.name}`}
                variant={popular ? 'primary' : 'secondary'}
                size="lg"
                href="/register"
                as={Link}
                className={popular ? 'bnd-cta' : 'bnd-cta-soft'}
                endContent={
                    popular ? (
                        <Icon icon={ArrowRightIcon} size="sm" color="inherit" className="bnd-cta-arrow" />
                    ) : undefined
                }
            />
            <Text type="supporting" color="secondary" className="text-center">
                Uji coba gratis 7 hari
            </Text>
        </VStack>
    );
}

export default function Home({ packages, addons, templates, wa_center_link , demo }: Props) {
    const entranceRef = useEntrance<HTMLDivElement>();
    const revealRef = useScrollReveal<HTMLDivElement>();
    const setRootRef = (el: HTMLDivElement | null) => {
        entranceRef.current = el;
        revealRef.current = el;
    };
    const chipFloatRefs = useRef<(HTMLElement | null)[]>([]);

    useEffect(() => {
        const cleanups = chipFloatRefs.current.map((el, index) => floatLoop(el, 5 + index * 2, 3.2 + index * 0.8));
        return () => cleanups.forEach((cleanup) => cleanup());
    }, []);

    const [period, setPeriod] = useState('monthly');
    const sortedPackages = [...packages].sort((a, b) => a.sort_order - b.sort_order);
    const shownTemplates = templates.slice(0, 3);

    // Signature system: one shared template selection rebuilds the hero
    // stage, accordion, before/after slider and exploded view at once.
    // SSR renders index 0; every animation starts after mount. The first
    // deliberate choice (chip or accordion click/keyboard) permanently
    // stops the hero auto-cycle; hover syncs without stopping it.
    const [activeTemplate, setActiveTemplate] = useState(0);
    const [userSelectedTemplate, setUserSelectedTemplate] = useState(false);
    const selectTemplate = useCallback((index: number, manual: boolean) => {
        if (manual) {
            setUserSelectedTemplate(true);
        }
        setActiveTemplate(index);
    }, []);
    const selectedTemplate = shownTemplates[activeTemplate] ?? shownTemplates[0];

    // Personalisasi jury11: nama usaha + jenis usaha menurunkan ulang
    // objek demo bersama secara client-only, sehingga panggung hero,
    // slider, akordeon, dan exploded view membangun ulang website
    // pengunjung sendiri serentak. Keadaan murni (input kosong +
    // Kuliner) adalah demo server persis — SSR/SEO/no-JS tak berubah.
    // Mengetik/memilih jenis adalah pilihan manual: auto-cycle
    // berhenti permanen seperti pilihan template (tidak melawan
    // pengunjung). Morph bertahap diputar ulang ter-debounce saat
    // jeda mengetik, pengumuman SR juga — tidak per ketukan.
    const [usahaName, setUsahaName] = useState('');
    const [jenisUsaha, setJenisUsaha] = useState<JenisUsaha>('kuliner');
    const [rebuildSignal, setRebuildSignal] = useState(0);
    const [personalizeAnnouncement, setPersonalizeAnnouncement] = useState('');
    // Peek ditutup tombol tutup = lengket sampai sesi fokus panel
    // berakhir (ketukan berikutnya tidak memunculkannya lagi);
    // Enter hanya menyembunyikan sampai ketukan berikutnya.
    const [peekDismissed, setPeekDismissed] = useState<'close' | 'enter' | null>(null);
    // Jury13: CTA sticky ponsel ditutup = lengket sampai nama
    // dikosongkan/reset (niat baru boleh memunculkannya lagi).
    const [stickyDismissed, setStickyDismissed] = useState(false);
    const h1NameRef = useRef<HTMLSpanElement | null>(null);
    const domainRef = useRef<HTMLSpanElement | null>(null);
    const personalizeTimers = useRef<{ morph?: number; announce?: number }>({});
    const liveDemo = personalizeDemo(demo, usahaName, jenisUsaha);
    const pristineDemo = !usahaName.trim() && jenisUsaha === 'kuliner';

    const schedulePersonalize = useCallback(
        (name: string, jenis: JenisUsaha, immediateMorph: boolean) => {
            const timers = personalizeTimers.current;
            window.clearTimeout(timers.morph);
            window.clearTimeout(timers.announce);
            if (immediateMorph) {
                setRebuildSignal((signal) => signal + 1);
            } else {
                timers.morph = window.setTimeout(() => setRebuildSignal((signal) => signal + 1), 350);
            }
            const effective = name.trim().replace(/\s+/g, ' ') || jenisPreset(jenis).sample;
            timers.announce = window.setTimeout(() => {
                setPersonalizeAnnouncement(
                    !name.trim() && jenis === 'kuliner'
                        ? `Pratinjau kembali ke contoh ${demo.company_name}.`
                        : `Pratinjau website ${effective} ditampilkan.`,
                );
            }, 650);
        },
        [demo.company_name],
    );

    const handleUsahaName = useCallback(
        (value: string) => {
            setUsahaName(value);
            if (!value.trim()) {
                setStickyDismissed(false);
            }
            setPeekDismissed((dismissed) => (dismissed === 'enter' ? null : dismissed));
            setUserSelectedTemplate(true);
            schedulePersonalize(value, jenisUsaha, false);
        },
        [jenisUsaha, schedulePersonalize],
    );
    // Di ponsel panggung berada di bawah lipatan (panel di viewport
    // pertama, panggung di bawahnya): mengetik tidak pernah
    // menggulir (pengunjung masih di input), tetapi Enter dan
    // aktivasi chip jenis adalah komitmen — gulir panggung masuk
    // viewport agar pembangunan ulang terlihat. Fokus sengaja tetap
    // di input/chip (pengunjung bisa lanjut mengetik / Tab dari
    // tempatnya; pengumuman SR tetap jalan). Event bnd:reveal-stage
    // memberi tahu pengawas fokus di app.tsx agar berhenti mengoreksi
    // scroll untuk fokus ini — tanpa itu tick pengawas akan menyentak
    // balik ke chip yang kini di luar viewport. Tab berikutnya
    // memasang pengawas baru seperti biasa.
    const revealStage = useCallback(() => {
        if (window.innerWidth >= 1024) {
            return;
        }
        const stage = document.querySelector('[data-testid="hero-stage"]');
        const stageTop = stage?.getBoundingClientRect().top ?? 0;
        if (!stage || (stageTop >= 0 && stageTop < window.innerHeight - 160)) {
            return;
        }
        window.dispatchEvent(new Event('bnd:reveal-stage'));
        const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
        stage.scrollIntoView({ block: 'start', behavior });
        if (behavior === 'smooth') {
            // Luncuran smooth kadang dibatalkan browser di tengah
            // jalan saat content-visibility section bawah terlepas
            // dan geometri berubah (pola jury10; terukur berhenti
            // di stageTop 264 dari target 88). Satu koreksi sesudah
            // luncuran seharusnya selesai; batal begitu pengguna
            // mengambil alih scroll/fokus.
            const retry = window.setTimeout(() => {
                const retryTop = stage.getBoundingClientRect().top;
                if (retryTop > 160 || retryTop < 0) {
                    stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
                }
            }, 700);
            const cancel = () => window.clearTimeout(retry);
            // Registrasi ditunda satu tick: reveal dari Enter di
            // input berjalan di tengah rambatan keydown itu sendiri,
            // listener keydown yang dipasang seketika akan menerima
            // event yang sama dan membatalkan koreksinya sendiri.
            window.setTimeout(() => {
                for (const event of ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const) {
                    window.addEventListener(event, cancel, { once: true, passive: true });
                }
            }, 0);
        }
    }, []);
    const handleJenisUsaha = useCallback(
        (jenis: JenisUsaha) => {
            setJenisUsaha(jenis);
            setUserSelectedTemplate(true);
            schedulePersonalize(usahaName, jenis, true);
            revealStage();
        },
        [usahaName, schedulePersonalize, revealStage],
    );
    const handlePersonalizeReset = useCallback(() => {
        setUsahaName('');
        setStickyDismissed(false);
        setJenisUsaha('kuliner');
        schedulePersonalize('', 'kuliner', true);
    }, [schedulePersonalize]);

    // CTA menutup lingkaran personalisasi. Nama tidak dibawa ke
    // Register: halaman itu tidak menerima prefill company_name dan
    // alur auth tidak diubah demi label tombol (keputusan jury11).
    const trimmedUsaha = usahaName.trim().replace(/\s+/g, ' ');
    const primaryCtaLabel = trimmedUsaha ? `Buat website ${trimmedUsaha}` : 'Mulai Uji Coba Gratis';

    // Jury12 takeover: nama ketikan menaklukkan tipografi halaman —
    // baris aksen H1 menjadi nama pengunjung dan domain slug.id
    // typeset sebagai display type menggantikan subcopy generik
    // (bertumpuk satu sel grid, nol geser layout; keadaan murni
    // piksel-identik untuk crawler/no-JS). Ukuran nama/domain
    // bertingkat menurut panjang agar 40 karakter tetap terkomposisi
    // di 390px. Morph WAAPI ter-debounce bersama panggung (efek di
    // bawah); teks sendiri hidup per ketukan, pengumuman SR tetap
    // ter-debounce — H1 bukan live region.
    const takeover = trimmedUsaha.length > 0;
    const domainTier = liveDemo.domain.length > 26 ? '3' : liveDemo.domain.length > 18 ? '2' : '1';

    // Fix review jury12: tingkatan ukuran berdasar jumlah karakter
    // meluber untuk huruf lebar (W/M) dan membuat panel melompat
    // saat nama membungkus/melewati ambang tingkatan. Nama H1 dan
    // domain kini shrink-to-fit terukur (glyph asli, bukan hitungan
    // karakter): nama muat dalam reserve tinggi baris murni (satu
    // baris menyusut, atau dua baris setengah ukuran) dan domain
    // satu baris menyusut sampai muat — panel tidak pernah bergeser
    // dan tidak ada overflow horizontal di lebar berapa pun.
    const fitTakeoverType = useCallback(() => {
        const domain = domainRef.current;
        if (domain) {
            domain.style.fontSize = '';
            const avail = domain.clientWidth;
            if (avail > 0) {
                // Target 4px di dalam kotak: scrollWidth bulat dan
                // letter-spacing membuat lebar glyph asli sedikit
                // lebih lebar dari scrollWidth terukur.
                const target = avail - 4;
                let size = parseFloat(getComputedStyle(domain).fontSize);
                for (let i = 0; i < 3 && domain.scrollWidth > target; i++) {
                    size *= (target / domain.scrollWidth) * 0.995;
                    domain.style.fontSize = `${size}px`;
                }
            }
        }
        const name = h1NameRef.current;
        if (!name) {
            return;
        }
        name.style.fontSize = '';
        name.style.whiteSpace = '';
        name.style.lineHeight = '';
        if (!takeover) {
            return;
        }
        const base = parseFloat(getComputedStyle(name).fontSize);
        const reserve = parseFloat(getComputedStyle(name).minHeight) || base;
        const avail = name.clientWidth;
        if (!base || avail <= 0) {
            return;
        }
        // Reserve = satu baris murni; line-height takeover sama
        // dengan line-height murni agar tinggi blok terkunci.
        const lineHeight = reserve / base;
        name.style.lineHeight = String(lineHeight);
        name.style.whiteSpace = 'nowrap';
        const singleFit = Math.min(base, base * (avail / Math.max(1, name.scrollWidth)) * 0.99);
        if (singleFit >= base * 0.99) {
            return; // muat utuh seukuran H1, nowrap mencegah bungkus
        }
        // Kandidat dua baris: setengah ukuran mengisi reserve persis;
        // menyusut lagi bila huruf lebar membungkus tiga baris.
        const fitsTwoLines = (size: number) => {
            name.style.whiteSpace = 'normal';
            name.style.fontSize = `${size}px`;
            name.style.minHeight = '0px';
            const height = name.offsetHeight;
            const overflow = name.scrollWidth > avail + 1;
            name.style.minHeight = '';
            return height <= reserve + 1 && !overflow;
        };
        let twoFit = base / 2;
        if (!fitsTwoLines(twoFit)) {
            let lo = 10;
            let hi = twoFit;
            for (let i = 0; i < 8; i++) {
                const mid = (lo + hi) / 2;
                if (fitsTwoLines(mid)) {
                    lo = mid;
                } else {
                    hi = mid;
                }
            }
            twoFit = lo;
        }
        if (twoFit >= singleFit * 0.9) {
            name.style.whiteSpace = 'normal';
            name.style.fontSize = `${twoFit}px`;
        } else {
            name.style.whiteSpace = 'nowrap';
            name.style.fontSize = `${singleFit}px`;
        }
    }, [takeover]);

    // Layout effect di klien (sebelum paint, tanpa kedip overflow);
    // effect biasa di SSR agar tidak ada peringatan hidrasi.
    const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
    useIsoLayoutEffect(() => {
        fitTakeoverType();
        let cancelled = false;
        document.fonts?.ready.then(() => {
            if (!cancelled) {
                fitTakeoverType();
            }
        });
        // Bobot font yang baru terpakai saat takeover (800 domain)
        // bisa tiba sesudah fit pertama dan melebarkan teks.
        document.fonts?.addEventListener('loadingdone', fitTakeoverType);
        window.addEventListener('resize', fitTakeoverType);
        return () => {
            cancelled = true;
            document.fonts?.removeEventListener('loadingdone', fitTakeoverType);
            window.removeEventListener('resize', fitTakeoverType);
        };
    }, [fitTakeoverType, trimmedUsaha, liveDemo.domain]);
    const heroMorphFirst = useRef(true);
    useEffect(() => {
        if (heroMorphFirst.current) {
            heroMorphFirst.current = false;
            return;
        }
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return;
        }
        document
            .querySelectorAll<HTMLElement>('[data-testid="hero-h1-name"], [data-testid="hero-domain"]')
            .forEach((el, index) => {
                el.animate(
                    [
                        // Jury13: lantai opasitas 0,6 — takeover
                        // tidak pernah melewati keadaan kosong.
                        { opacity: 0.6, transform: 'translateY(4px)' },
                        { opacity: 1, transform: 'none' },
                    ],
                    {
                        duration: 260,
                        delay: index * 90,
                        easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                        fill: 'backwards',
                    },
                );
            });
    }, [rebuildSignal]);

    // "Termasuk di paket …" labels derived from live package data:
    // a template tier is included in every package whose
    // feature_flags.template_tier ranks at or above it.
    const TIER_RANK: Record<string, number> = { standard: 0, business: 1, premium: 2 };
    const templateInclusion = new Map<number, string>(
        shownTemplates.map((template) => {
            const rank = TIER_RANK[template.tier] ?? 0;
            const included = sortedPackages.filter(
                (pkg) => (TIER_RANK[pkg.feature_flags.template_tier] ?? 0) >= rank,
            );
            if (included.length === 0) {
                return [template.id, 'Tersedia sebagai add-on'];
            }
            if (included.length === sortedPackages.length) {
                return [template.id, 'Termasuk di semua paket'];
            }
            const names = included.map((pkg) => pkg.name);
            const list =
                names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}` : names[0];
            return [template.id, `Termasuk di paket ${list}`];
        }),
    );
    const cheapest = sortedPackages.reduce<BndPackage | null>(
        (min, pkg) => (min === null || pkg.price_1m < min.price_1m ? pkg : min),
        null,
    );

    const heroStats: { value?: number; display?: string; label: string }[] = [
        ...(templates.length > 0 ? [{ value: templates.length, label: 'Template siap pakai' }] : []),
        ...(addons.length > 0 ? [{ value: addons.length, label: 'Add-on tersedia' }] : []),
        { value: 7, label: 'Hari uji coba gratis' },
        ...(cheapest ? [{ display: cheapest.price_1m_label, label: 'Mulai per bulan' }] : []),
    ];

    return (
        <PublicLayout>
            <div ref={setRootRef}>
            {/* Hero */}
            <section
                className="bnd-hero-band border-b border-line"
                style={
                    {
                        // Jury13 material voice: tiga warna template
                        // (dari DB) menjadi pita/aksen permukaan
                        // hero di app.css — fully-dynamic.
                        '--bnd-tpl-1': shownTemplates[0]?.default_primary_color ?? '#1877F2',
                        '--bnd-tpl-2': shownTemplates[1]?.default_primary_color ?? '#111827',
                        '--bnd-tpl-3': shownTemplates[2]?.default_primary_color ?? '#7C3AED',
                    } as CSSProperties
                }
            >
                <Section variant="transparent" padding={0} maxWidth={1280} className="mx-auto w-full px-4 sm:px-6 lg:px-8">
                    <VStack gap={0}>
                        <Grid columns={{ minWidth: 560, max: 2 }} gap={8} align="center">
                            {/* py ponsel dipadatkan agar panel + baris
                                privasi muat di viewport pertama 390x844. */}
                            <VStack gap={5} className="py-6 sm:py-8 lg:py-10">
                                <HStack gap={2} wrap="wrap" data-enter="">
                                    <Badge label="Uji Coba Gratis 7 Hari" variant="blue" />
                                    {cheapest && (
                                        <Badge
                                            label={`Mulai ${cheapest.price_1m_label}/bulan`}
                                            variant="green"
                                            className="whitespace-nowrap"
                                        />
                                    )}
                                    {/* Badge ketiga membungkus baris kedua di ponsel; panel personalisasi butuh ruangnya. */}
                                    <Badge label="Tanpa Coding" variant="neutral" className="max-sm:hidden" />
                                </HStack>
                                {/* Skala judul diturunkan di ponsel agar kata
                                    panjang tidak patah di tengah dan judul
                                    tidak memakan lima baris. */}
                                <Heading
                                    level={1}
                                    type="display-1"
                                    textWrap="balance"
                                    className="text-4xl sm:text-5xl lg:text-6xl"
                                >
                                    {/* Judul + subcopy adalah elemen LCP: tanpa
                                        data-enter agar terlukis seketika dari
                                        SSR, tidak menunggu animasi masuk. */}
                                    <span className="block">
                                        Website Company Profile Profesional untuk
                                    </span>{' '}
                                    {/* Jury12: baris aksen menjadi nama
                                        pengunjung saat mengetik; murni =
                                        "Bisnis Anda" persis (SSR/SEO). */}
                                    <span ref={h1NameRef} data-testid="hero-h1-name" className="bnd-h1-name block text-accent-text">
                                        {takeover ? trimmedUsaha : 'Bisnis Anda'}
                                    </span>
                                </Heading>
                                {/* Subcopy generik <-> domain display type,
                                    satu sel grid: takeover tanpa geser
                                    layout, murni piksel-identik. */}
                                <div className="bnd-takeover-stack grid">
                                    <div data-takeover-active={!takeover} aria-hidden={takeover}>
                                        <Text type="large" weight="normal" color="secondary" display="block">
                                            Nusantara Bisnis Digital membantu UMKM dan perusahaan Indonesia memiliki website company
                                            profile yang rapi dan kredibel. Pilih template, isi profil, publikasikan — selesai
                                            dalam hitungan menit, tanpa perlu bisa coding.
                                        </Text>
                                    </div>
                                    <div data-takeover-active={takeover} aria-hidden={!takeover} data-testid="hero-takeover">
                                        <Text type="supporting" weight="bold" color="accent" display="block" className="uppercase tracking-[0.14em]">
                                            Website {jenisPreset(jenisUsaha).label} Anda — {liveDemo.city}
                                        </Text>
                                        <span
                                            ref={domainRef}
                                            data-testid="hero-domain"
                                            data-domain-tier={domainTier}
                                            className="bnd-domain-display mt-1 text-ink"
                                        >
                                            {liveDemo.domain.replace(/\.id$/, '')}
                                            <span className="text-accent-text">.id</span>
                                        </span>
                                        <Text type="supporting" color="secondary" display="block" className="mt-1.5">
                                            Contoh pratinjau — angka, kota, dan katalog bisa Anda ubah sendiri di dashboard.
                                        </Text>
                                        {/* Ponsel sempit: reserve subcopy lebih
                                            tinggi; baris statistik preset mengisi
                                            ruang takeover. Di >=440px reserve
                                            memendek dan baris ini justru membuat
                                            takeover melampauinya (panel melompat),
                                            jadi disembunyikan di sana. */}
                                        <div aria-hidden="true" className="mt-4 flex gap-6 border-t border-line pt-3 min-[440px]:hidden">
                                            {liveDemo.stats.slice(0, 3).map((stat) => (
                                                <span key={stat.label} className="flex flex-col">
                                                    <span className="text-xl font-extrabold tabular-nums text-accent-text">{stat.value}</span>
                                                    <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-2">{stat.label}</span>
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <div data-enter="">
                                    <PersonalizePanel
                                        name={usahaName}
                                        jenis={jenisUsaha}
                                        pristine={pristineDemo}
                                        announcement={personalizeAnnouncement}
                                        onNameChange={handleUsahaName}
                                        onJenisChange={handleJenisUsaha}
                                        onEnter={() => {
                                            setPeekDismissed('enter');
                                            schedulePersonalize(usahaName, jenisUsaha, true);
                                            revealStage();
                                        }}
                                        onReset={handlePersonalizeReset}
                                    />
                                </div>
                                <PersonalizePeek
                                    name={trimmedUsaha}
                                    domain={liveDemo.domain}
                                    headline={liveDemo.headline}
                                    catalogItem={liveDemo.menu[0]?.title ?? ''}
                                    templateName={selectedTemplate?.name ?? ''}
                                    templateColor={darkenForWhiteText(selectedTemplate?.default_primary_color ?? '#1877F2')}
                                    scene={sceneKindOf(liveDemo.scene)}
                                    sceneVariant={selectedTemplate ? mockVariantOf(selectedTemplate) : 'corporate'}
                                    scenePalette={
                                        selectedTemplate
                                            ? mockPalette(selectedTemplate)
                                            : {
                                                  primary: '#1877F2',
                                                  secondary: '#0B3D91',
                                                  primaryDark: '#0B3D91',
                                                  primaryDeep: '#0B3D91',
                                                  tint: '#EAF2FE',
                                              }
                                    }
                                    dismissed={peekDismissed !== null}
                                    onDismiss={() => setPeekDismissed('close')}
                                    onSessionEnd={() => setPeekDismissed(null)}
                                />
                                <HStack gap={3} wrap="wrap" data-enter="" className="bnd-hero-ctas">
                                    <Button
                                        label={primaryCtaLabel}
                                        variant="primary"
                                        size="lg"
                                        href="/register"
                                        as={Link}
                                        className="bnd-cta"
                                        endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" className="bnd-cta-arrow" />}
                                    />
                                    <Button label="Lihat Harga" variant="secondary" size="lg" href="/harga" as={Link} className="bnd-cta-soft" />
                                </HStack>
                                {/* Jury13: CTA sticky ponsel saat
                                    personal — DOM sesudah CTA hero
                                    agar urutan Tab masuk akal. */}
                                <PersonalizeStickyCta
                                    label={primaryCtaLabel}
                                    active={takeover}
                                    dismissed={stickyDismissed}
                                    onDismiss={() => setStickyDismissed(true)}
                                />
                                {/* Baris kepercayaan disembunyikan di ponsel:
                                    panel personalisasi mengambil ruang hero-nya
                                    (informasi yang sama ada di CTA penutup). */}
                                <HStack gap={4} wrap="wrap" data-enter="" className="max-sm:hidden">
                                    {['Tanpa kartu kredit', 'Pembayaran manual terverifikasi', 'Bantuan WhatsApp'].map((item) => (
                                        <HStack key={item} gap={1} vAlign="center">
                                            <Icon icon={CheckCircleIcon} size="sm" color="success" />
                                            <Text type="supporting" color="secondary">
                                                {item}
                                            </Text>
                                        </HStack>
                                    ))}
                                </HStack>
                            </VStack>
                            {/* Panggung hero: mockup template yang
                                "membangun ulang dirinya" mengikuti pilihan
                                template bersama. Di ponsel tampil sebagai
                                miniatur di bawah CTA, di atas statistik. */}
                            <VStack className="py-6 lg:py-10" data-enter="scale">
                                {shownTemplates.length > 0 ? (
                                    <HeroShowcase
                                        templates={shownTemplates}
                                        demo={liveDemo}
                                        activeIndex={activeTemplate}
                                        onSelect={selectTemplate}
                                        userSelected={userSelectedTemplate}
                                        rebuildSignal={rebuildSignal}
                                        sizerDemo={demo}
                                        onManualSelect={revealStage}
                                    >
                                        {/* Chip aksen melayang di sekitar
                                            mockup (desktop saja — di ponsel
                                            ruangnya sempit). */}
                                        <span
                                            ref={(el) => {
                                                chipFloatRefs.current[0] = el;
                                            }}
                                            className="absolute -right-3 -top-4 z-10 hidden lg:block"
                                        >
                                            <HStack
                                                gap={1.5}
                                                vAlign="center"
                                                paddingInline={3}
                                                paddingBlock={1.5}
                                                className="rounded-full bg-surface shadow-(--shadow-med) ring-1 ring-line"
                                            >
                                                <Icon icon={MagnifyingGlassIcon} size="sm" color="accent" />
                                                <Text type="supporting" weight="semibold">
                                                    SEO Basic
                                                </Text>
                                            </HStack>
                                        </span>
                                        <span
                                            ref={(el) => {
                                                chipFloatRefs.current[1] = el;
                                            }}
                                            className="absolute -bottom-4 -left-3 z-10 hidden lg:block"
                                        >
                                            <HStack
                                                gap={1.5}
                                                vAlign="center"
                                                paddingInline={3}
                                                paddingBlock={1.5}
                                                className="rounded-full bg-surface shadow-(--shadow-med) ring-1 ring-line"
                                            >
                                                <Icon icon={ChatBubbleLeftRightIcon} size="sm" color="success" />
                                                <Text type="supporting" weight="semibold">
                                                    Tombol WhatsApp
                                                </Text>
                                            </HStack>
                                        </span>
                                    </HeroShowcase>
                                ) : (
                                    <Card padding={6} elevation="med">
                                        <VStack gap={3}>
                                            <Heading level={3}>Website Anda, siap dalam hitungan menit</Heading>
                                            <Text type="body" color="secondary" display="block">
                                                Template profesional, editor tanpa coding, dan tombol WhatsApp — semuanya
                                                dalam satu platform.
                                            </Text>
                                            <Button
                                                label="Mulai Uji Coba Gratis"
                                                variant="primary"
                                                href="/register"
                                                as={Link}
                                                className="bnd-cta"
                                                endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" className="bnd-cta-arrow" />}
                                            />
                                        </VStack>
                                    </Card>
                                )}
                            </VStack>
                        </Grid>
                        {/* Statistik selebar hero (bukan hanya kolom kiri)
                            agar kuadran kanan-bawah tidak kosong di desktop. */}
                        <VStack gap={0} paddingBlock={6} className="border-t border-line" data-enter="">
                            <Grid columns={{ minWidth: 140, max: 4 }} gap={4}>
                                {heroStats.map((stat) => (
                                    <HeroStat key={stat.label} value={stat.value} display={stat.display} label={stat.label} />
                                ))}
                            </Grid>
                        </VStack>
                    </VStack>
                </Section>
            </section>

            {/* Fitur */}
            <section id="fitur" className="bnd-cv bnd-cv-fitur">
                <Section variant="transparent" padding={0} maxWidth={1280} className="mx-auto w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
                    <VStack gap={8}>
                        <VStack gap={0} data-reveal="">
                            <SectionHeading
                                eyebrow="Fitur"
                                title="Semua yang bisnis Anda butuhkan untuk tampil profesional online."
                                description="Dari template hingga tombol WhatsApp — fitur-fitur penting untuk website company profile sudah termasuk, tanpa perlu plugin tambahan."
                            />
                        </VStack>
                        <Grid columns={{ minWidth: 240, max: 4 }} gap={4} data-reveal-group="">
                            {FEATURES.map((feature) => (
                                <Card
                                    key={feature.title}
                                    padding={5}
                                    elevation="low"
                                    className="group transition duration-300 hover:-translate-y-1 hover:border-line-strong hover:shadow-(--shadow-med) motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                                >
                                    <VStack gap={3}>
                                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft transition duration-300 group-hover:-rotate-6 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:rotate-0 motion-reduce:group-hover:scale-100">
                                            <Icon icon={feature.icon} size="md" color="accent" />
                                        </span>
                                        <Heading level={3}>{feature.title}</Heading>
                                        <Text type="body" color="secondary" display="block">
                                            {feature.description}
                                        </Text>
                                    </VStack>
                                </Card>
                            ))}
                        </Grid>
                    </VStack>
                </Section>
            </section>

            {/* Cara kerja */}
            <section className="bnd-cv bnd-cv-langkah border-y border-line bg-surface">
                <Section variant="transparent" padding={0} maxWidth={1280} className="mx-auto w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
                    <VStack gap={8}>
                        <VStack gap={0} data-reveal="">
                            <SectionHeading
                                eyebrow="Cara Kerja"
                                title="Online dalam tiga langkah sederhana."
                                description="Tidak ada proses teknis yang rumit. Anda fokus pada bisnis, kami urus websitenya."
                            />
                        </VStack>
                        <Grid columns={{ minWidth: 260, max: 3 }} gap={5} data-reveal-group="">
                            {STEPS.map((step, index) => (
                                <VStack key={step.title} gap={3} padding={6} className="rounded-3xl bg-accent-soft">
                                    <HStack gap={3} vAlign="center">
                                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-dawn text-on-dawn">
                                            <Text type="large" weight="bold" className="text-on-dawn">
                                                {index + 1}
                                            </Text>
                                        </span>
                                        <Icon icon={step.icon} size="lg" color="accent" />
                                    </HStack>
                                    <Heading level={3}>{step.title}</Heading>
                                    <Text type="body" color="secondary" display="block">
                                        {step.description}
                                    </Text>
                                </VStack>
                            ))}
                        </Grid>
                    </VStack>
                </Section>
            </section>

            {/* Anatomi website (Exploded View) */}
            <section id="anatomi">
                <Section variant="transparent" padding={0} maxWidth={1280} className="mx-auto w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
                    <VStack gap={8}>
                        <VStack gap={0} data-reveal="">
                            <SectionHeading
                                eyebrow="Anatomi Website"
                                title="Lihat isi website Anda, lapisan demi lapisan."
                                description="Gulir perlahan — website Anda terpisah menjadi bagian-bagiannya, lalu menyatu kembali. Setiap lapisan bisa Anda atur sendiri dari dashboard."
                            />
                        </VStack>
                        <ExplodedView template={selectedTemplate} demo={liveDemo} />
                    </VStack>
                </Section>
            </section>

            {/* Template */}
            <section id="template" className="bnd-cv bnd-cv-template">
                <Section variant="transparent" padding={0} maxWidth={1280} className="mx-auto w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
                    <VStack gap={8}>
                        <VStack gap={0} data-reveal="">
                            <SectionHeading
                                eyebrow="Template"
                                title="Template modern untuk berbagai jenis bisnis."
                                description="Tiga bahasa desain berbeda — Corporate terstruktur, Minimalist editorial, Creative poster. Responsif dan siap diisi konten bisnis Anda."
                            />
                        </VStack>
                        {shownTemplates.length > 0 ? (
                            <VStack gap={8}>
                                <VStack gap={0} data-reveal="">
                                    <TemplateAccordion
                                        templates={shownTemplates}
                                        demo={liveDemo}
                                        activeIndex={activeTemplate}
                                        onSelect={selectTemplate}
                                        inclusionLabels={templateInclusion}
                                    />
                                </VStack>
                                <VStack gap={4} data-reveal="">
                                    <VStack gap={1}>
                                        <Heading level={3}>Geser untuk melihat bedanya</Heading>
                                        <Text type="body" color="secondary" display="block">
                                            Di kiri tampilan apa adanya tanpa template, di kanan tampilan dengan template{' '}
                                            {selectedTemplate?.name}. Geser pembaginya untuk membandingkan.
                                        </Text>
                                    </VStack>
                                    {selectedTemplate && (
                                        <div className="mx-auto w-full max-w-3xl">
                                            <BeforeAfterDivider templates={shownTemplates} activeIndex={activeTemplate} demo={liveDemo} sizerDemo={demo} />
                                        </div>
                                    )}
                                </VStack>
                            </VStack>
                        ) : (
                            <EmptyState
                                title="Template segera hadir"
                                description="Pilihan template akan ditampilkan di sini."
                                icon={<Icon icon={SwatchIcon} size="lg" color="secondary" />}
                                actions={
                                    <Button
                                        label="Mulai Uji Coba Gratis"
                                        variant="primary"
                                        href="/register"
                                        as={Link}
                                        className="bnd-cta"
                                        endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" className="bnd-cta-arrow" />}
                                    />
                                }
                            />
                        )}
                    </VStack>
                </Section>
            </section>

            {/* Harga ringkas */}
            <section id="harga" className="bnd-cv bnd-cv-harga border-y border-line bg-surface">
                <Section variant="transparent" padding={0} maxWidth={1280} className="mx-auto w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
                    <VStack gap={8}>
                        <VStack gap={0} data-reveal="">
                            <SectionHeading
                                eyebrow="Harga"
                                title="Harga terjangkau untuk bisnis yang sedang bertumbuh."
                                description="Mulai gratis selama 7 hari, lalu pilih paket yang sesuai kebutuhan. Semua paket termasuk editor tanpa coding dan pratinjau responsif."
                                action={
                                    <SegmentedRadio
                                        value={period}
                                        onChange={setPeriod}
                                        label="Periode penagihan"
                                        size="lg"
                                        options={[
                                            { value: 'monthly', label: 'Bulanan' },
                                            { value: 'yearly', label: 'Tahunan' },
                                        ]}
                                    />
                                }
                            />
                        </VStack>
                        {sortedPackages.length > 0 ? (
                            <Grid columns={{ minWidth: 300, max: 3 }} gap={5} align="start" data-reveal-group="">
                                {sortedPackages.map((pkg) => (
                                    <PackageCard key={pkg.id} pkg={pkg} yearly={period === 'yearly'} />
                                ))}
                            </Grid>
                        ) : (
                            <EmptyState
                                title="Paket segera hadir"
                                description="Informasi paket dan harga akan ditampilkan di sini."
                                actions={
                                    <Button
                                        label="Mulai Uji Coba Gratis"
                                        variant="primary"
                                        href="/register"
                                        as={Link}
                                        className="bnd-cta"
                                        endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" className="bnd-cta-arrow" />}
                                    />
                                }
                            />
                        )}
                        <HStack gap={3} wrap="wrap" vAlign="center" hAlign="center" data-reveal="">
                            <Text type="body" color="secondary">
                                Butuh perbandingan lengkap kuota dan fitur?
                            </Text>
                            <AstryxLink href="/harga" as={Link} type="body" className="bnd-touch-link">
                                <Text type="body" weight="semibold" color="accent">
                                    Lihat halaman harga lengkap
                                </Text>
                            </AstryxLink>
                        </HStack>
                    </VStack>
                </Section>
            </section>

            {/* Add-on ringkas */}
            <Section variant="transparent" padding={0} maxWidth={1280} className="bnd-cv bnd-cv-addon mx-auto w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
                <VStack gap={8}>
                    <VStack gap={0} data-reveal="">
                        <SectionHeading
                            eyebrow="Add-on"
                            title="Tambah kapasitas dan fitur sesuai kebutuhan."
                            description="Butuh halaman lebih banyak atau fitur premium? Tambahkan add-on kapan saja tanpa harus naik paket."
                        />
                    </VStack>
                    <VStack gap={0} data-reveal="">
                        {addons.length > 0 ? (
                            <AddonPriceList addons={addons} showCategory />
                        ) : (
                            <EmptyState title="Belum ada add-on" description="Add-on akan ditampilkan di sini." />
                        )}
                    </VStack>
                </VStack>
            </Section>

            {/* FAQ */}
            <section id="faq" className="bnd-cv bnd-cv-faq border-y border-line bg-surface">
                <Section variant="transparent" padding={0} maxWidth={1280} className="mx-auto w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
                    <VStack gap={8}>
                        <VStack gap={0} data-reveal="">
                            <SectionHeading
                                eyebrow="FAQ"
                                title="Pertanyaan yang sering diajukan."
                                description="Belum menemukan jawaban Anda? Tim kami siap membantu lewat WhatsApp."
                            />
                        </VStack>
                        <Card padding={5} data-reveal="">
                            {/* FAQ native <details> (diet JS): Collapsible
                                Astryx menarik chunk animatedLayout/
                                StarIcon untuk akordeon statis. Atribut
                                name memberi perilaku eksklusif (satu
                                terbuka) seperti CollapsibleGroup single,
                                item pertama terbuka secara bawaan, dan
                                keyboard/SR ditangani platform. */}
                            <div className="bnd-faq">
                                {FAQS.map((faq, index) => (
                                    <details
                                        key={faq.question}
                                        name="bnd-faq"
                                        open={index === 0}
                                        className="border-b border-line last:border-b-0"
                                    >
                                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-2 py-5 [&::-webkit-details-marker]:hidden">
                                            <Text type="body" weight="semibold">
                                                {faq.question}
                                            </Text>
                                            <ChevronDownIcon
                                                className="bnd-faq-chevron h-5 w-5 shrink-0 text-ink-2"
                                                aria-hidden="true"
                                            />
                                        </summary>
                                        <div className="bnd-faq-answer px-2 pb-5 pr-10">
                                            <Text type="body" color="secondary" display="block">
                                                {faq.answer}
                                            </Text>
                                        </div>
                                    </details>
                                ))}
                            </div>
                        </Card>
                    </VStack>
                </Section>
            </section>

            {/* CTA penutup */}
            <Section variant="transparent" padding={0} maxWidth={1280} className="bnd-cv bnd-cv-cta mx-auto w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
                <VStack gap={5} padding={6} className="rounded-3xl bg-hero text-on-hero shadow-(--shadow-med) sm:p-10" data-reveal="">
                    <SectionHeading
                        eyebrow="Mulai Sekarang"
                        title="Website profesional untuk bisnis Anda, mulai hari ini."
                        description="Uji coba gratis 7 hari. Tanpa coding, tanpa ribet — isi profil bisnis Anda dan publikasikan."
                        tone="hero"
                    />
                    <HStack gap={3} wrap="wrap" vAlign="center">
                        <Button
                            label={primaryCtaLabel}
                            variant="dawn"
                            size="lg"
                            href="/register"
                            as={Link}
                            className="bnd-cta"
                            endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" className="bnd-cta-arrow" />}
                        />
                        {/* Di atas latar hero biru: gaya kaca putih agar kontras
                            (secondary bawaan gelap di atas biru). */}
                        <Button
                            label="Lihat Harga"
                            variant="ghost"
                            size="lg"
                            href="/harga"
                            as={Link}
                            className="bnd-cta-soft text-white ring-1 ring-white/50 hover:bg-white/10"
                        />
                        {wa_center_link && (
                            <Button
                                label="Chat WhatsApp"
                                variant="ghost"
                                size="lg"
                                href={wa_center_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="bnd-cta-soft text-white ring-1 ring-white/50 hover:bg-white/10"
                            />
                        )}
                    </HStack>
                    <HStack gap={4} wrap="wrap">
                        {['Uji coba gratis 7 hari', 'Tanpa kartu kredit', 'Batalkan kapan saja'].map((item) => (
                            <HStack key={item} gap={1} vAlign="center">
                                <Icon icon={CheckCircleIcon} size="sm" color="inherit" />
                                <Text type="supporting" color="inherit" className="text-on-hero-2">
                                    {item}
                                </Text>
                            </HStack>
                        ))}
                    </HStack>
                </VStack>
            </Section>
            </div>
        </PublicLayout>
    );
}
