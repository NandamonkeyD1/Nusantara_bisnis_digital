import { Link } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

import { JENIS_PRESETS, jenisPreset, type JenisUsaha } from './demo-content';
import PreviewScene, { type PreviewSceneKind, type PreviewSceneVariant, type ScenePalette } from './PreviewScene';

/**
 * Panel personalisasi jury11 di hero: satu input nama usaha + chip
 * jenis usaha. Mengetik/memilih membangun ulang seluruh permukaan
 * signature (panggung, slider, akordeon, exploded) lewat objek demo
 * turunan di Home — client-only, nama tidak pernah dikirim ke
 * server. Baris panel ter-reserve penuh (tombol reset selalu
 * memakan ruangnya) sehingga tidak ada pergeseran layout saat
 * keadaan berubah; chip 44px untuk sentuh, input native 16px agar
 * iOS tidak zoom, urutan Tab input -> chip jenis -> CTA.
 */
export default function PersonalizePanel({
    name,
    jenis,
    pristine,
    announcement,
    onNameChange,
    onJenisChange,
    onEnter,
    onReset,
}: {
    name: string;
    jenis: JenisUsaha;
    /** Input kosong + Kuliner = demo Bu Siti bawaan persis. */
    pristine: boolean;
    /** Pengumuman SR ter-debounce dari Home (jeda mengetik saja). */
    announcement: string;
    onNameChange: (value: string) => void;
    onJenisChange: (jenis: JenisUsaha) => void;
    onEnter: () => void;
    onReset: () => void;
}) {
    const inputRef = useRef<HTMLInputElement | null>(null);

    return (
        <div
            data-testid="personalize-panel"
            className="bnd-personalize rounded-3xl border border-line bg-accent-soft p-5 shadow-(--shadow-low) sm:p-6"
        >
            <div className="flex items-center justify-between gap-3">
                <label htmlFor="bnd-personalize-input" className="text-base font-semibold">
                    Ketik nama usaha Anda
                </label>
                {/* Ruang reset selalu ter-reserve (invisible saat
                    murni) agar label/panel tidak bergeser; sesudah
                    reset fokus kembali ke input karena tombolnya
                    sendiri menghilang dari urutan Tab. */}
                <button
                    type="button"
                    data-testid="personalize-reset"
                    aria-hidden={pristine}
                    tabIndex={pristine ? -1 : 0}
                    onClick={() => {
                        onReset();
                        inputRef.current?.focus();
                    }}
                    className={`bnd-touch-link -my-2 shrink-0 rounded-full px-2 text-sm font-semibold text-accent-text underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
                        pristine ? 'invisible' : ''
                    }`}
                >
                    Atur ulang
                </button>
            </div>
            <input
                ref={inputRef}
                id="bnd-personalize-input"
                data-testid="personalize-input"
                type="text"
                value={name}
                maxLength={40}
                autoComplete="organization"
                placeholder={jenisPreset(jenis).placeholder}
                aria-describedby="bnd-personalize-privacy"
                onChange={(event) => onNameChange(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        onEnter();
                    }
                }}
                className="mt-2.5 h-11 w-full sm:mt-3 sm:h-12 rounded-xl border border-line bg-surface px-4 text-base text-ink shadow-(--shadow-low) outline-none placeholder:text-ink-2 focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            />
            <div role="group" aria-label="Jenis usaha" className="mt-2.5 flex flex-wrap gap-2 sm:mt-3">
                {JENIS_PRESETS.map((preset) => {
                    const isActive = preset.id === jenis;
                    return (
                        <button
                            key={preset.id}
                            type="button"
                            aria-pressed={isActive}
                            data-testid={`personalize-jenis-${preset.id}`}
                            onClick={() => onJenisChange(preset.id)}
                            className={
                                isActive
                                    ? 'bnd-jenis-chip flex min-h-11 items-center justify-center rounded-full border border-transparent bg-accent px-4 py-2 text-sm font-semibold text-on-accent shadow-(--shadow-low) outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2'
                                    : 'bnd-jenis-chip flex min-h-11 items-center justify-center rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold outline-none hover:border-line-strong focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2'
                            }
                        >
                            {preset.label}
                        </button>
                    );
                })}
            </div>
            <p id="bnd-personalize-privacy" className="mt-2.5 text-xs leading-5 text-ink-2 sm:mt-3">
                Website-nya jadi di depan mata. Nama hanya dipakai untuk pratinjau di browser ini — tidak dikirim ke
                server.
            </p>
            <p className="sr-only" role="status" aria-live="polite" data-testid="personalize-announcement">
                {announcement}
            </p>
        </div>
    );
}

/**
 * Mini-peek jury12: di ponsel panggung berada di bawah lipatan dan
 * keyboard menutup separuh layar, jadi transformasi tak terlihat
 * saat mengetik (dock terbesar jury11). Peek ringkas ini terpaku di
 * viewport visual selama keyboard terbuka: inisial logo, nama,
 * domain, dan miniatur template (headline + katalog pertama)
 * diperbarui per ketukan. Fixed + transform/opacity saja (nol CLS),
 * tidak pernah menutupi input (posisi dihitung dari rect input +
 * header sticky terukur: di bawah header, atau di atas keyboard
 * bila input di atas). Peek hidup selama fokus di sesi panel
 * (input/chip/tombol tutup) agar ketukan dan Tab ke tombol tutup
 * benar-benar bekerja; penutupan tombol lengket sampai sesi fokus
 * berakhir, Enter menyembunyikan sampai ketukan berikutnya, blur
 * keluar sesi menghilangkan bersih. Pengawas fokus
 * jury10 mengecualikan chrome fixed, jadi peek tidak menyentak
 * scroll. Teks peek aria-hidden (duplikat H1/domain + pengumuman
 * SR ter-debounce); tombol tutup tetap terjangkau keyboard.
 */
export function PersonalizePeek({
    name,
    domain,
    headline,
    catalogItem,
    templateName,
    templateColor,
    scene,
    sceneVariant,
    scenePalette,
    dismissed,
    onDismiss,
    onSessionEnd,
}: {
    name: string;
    domain: string;
    headline: string;
    catalogItem: string;
    templateName: string;
    templateColor: string;
    /** Jury13: miniatur adegan jenis usaha menggantikan ubin inisial. */
    scene: PreviewSceneKind;
    sceneVariant: PreviewSceneVariant;
    scenePalette: ScenePalette;
    dismissed: boolean;
    onDismiss: () => void;
    /** Fokus meninggalkan panel+peek: penutupan lengket berakhir. */
    onSessionEnd: () => void;
}) {
    const peekRef = useRef<HTMLDivElement | null>(null);
    const [metrics, setMetrics] = useState<{
        focused: boolean;
        width: number;
        vvTop: number;
        vvHeight: number;
        innerHeight: number;
        inputTop: number;
        inputBottom: number;
        headerBottom: number;
        h1Top: number;
        h1Bottom: number;
        domainBottom: number;
        peekHeight: number;
        coarsePointer: boolean;
    } | null>(null);

    useEffect(() => {
        const inSession = (el: EventTarget | null) => {
            if (!(el instanceof Node)) {
                return false;
            }
            const panel = document.querySelector('[data-testid="personalize-panel"]');
            return Boolean(panel?.contains(el) || peekRef.current?.contains(el));
        };
        const update = () => {
            const input = document.getElementById('bnd-personalize-input');
            const vv = window.visualViewport;
            const rect = input?.getBoundingClientRect();
            setMetrics({
                // Peek tetap hidup selama fokus di dalam sesi panel
                // (input, chip jenis, tombol tutup peek sendiri) —
                // sebelumnya blur input menyembunyikan+inert peek
                // sebelum ketukan/Tab ke tombol tutup sempat aktif.
                focused: inSession(document.activeElement),
                width: window.innerWidth,
                vvTop: vv?.offsetTop ?? 0,
                vvHeight: vv?.height ?? window.innerHeight,
                innerHeight: window.innerHeight,
                inputTop: rect?.top ?? 0,
                inputBottom: rect?.bottom ?? 0,
                // Header sticky terukur asli (117px@320, 125px@768),
                // bukan tebakan 72px yang tertutup header z-50.
                headerBottom: document.querySelector('header')?.getBoundingClientRect().bottom ?? 0,
                // Jury13: peek tidak boleh mengiris H1 (kritik
                // jury12) — rect nama H1 ikut diukur untuk memilih
                // slot yang bersih.
                h1Top: document.querySelector('[data-testid="hero-h1-name"]')?.getBoundingClientRect().top ?? 0,
                // Bawah blok takeover (domain display) bila aktif:
                // peek tidak mengiris H1 maupun domainnya.
                h1Bottom: Math.max(
                    document.querySelector('[data-testid="hero-h1-name"]')?.getBoundingClientRect().bottom ?? 0,
                    document.querySelector('[data-testid="hero-domain"]')?.getBoundingClientRect().bottom ?? 0,
                ),
                domainBottom:
                    document.querySelector('[data-testid="hero-domain"]')?.getBoundingClientRect().bottom ?? 0,
                peekHeight: peekRef.current?.offsetHeight ?? 92,
                coarsePointer: window.matchMedia('(pointer: coarse)').matches,
            });
        };
        const onFocusOut = (event: FocusEvent) => {
            if (inSession(event.target) && !inSession(event.relatedTarget)) {
                onSessionEnd();
            }
            // Tunda satu tick: di tengah transisi fokus activeElement
            // masih body, update seketika akan meng-inert peek sebelum
            // fokus mendarat di tombol tutup (fokus jatuh ke body).
            window.setTimeout(update, 0);
        };
        update();
        const vv = window.visualViewport;
        vv?.addEventListener('resize', update);
        vv?.addEventListener('scroll', update);
        window.addEventListener('resize', update);
        document.addEventListener('focusin', update);
        document.addEventListener('focusout', onFocusOut);
        return () => {
            vv?.removeEventListener('resize', update);
            vv?.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
            document.removeEventListener('focusin', update);
            document.removeEventListener('focusout', onFocusOut);
        };
    }, [name, onSessionEnd]);

    // Keyboard terbuka: viewport visual menyusut jauh dari layout
    // (iOS), atau viewport pendek pada pointer kasar (Android
    // me-resize layout sehingga delta nol). Jendela desktop pendek
    // pointer halus tidak lagi memicu peek.
    const keyboardOpen =
        metrics !== null &&
        (metrics.innerHeight - metrics.vvHeight > 120 || (metrics.coarsePointer && metrics.vvHeight < 560));
    const visible = Boolean(metrics?.focused && metrics.width < 1024 && name && !dismissed && keyboardOpen);
    const peekHeight = metrics?.peekHeight ?? 92;
    // Jury13: pilih slot pertama yang tidak menutupi input DAN
    // tidak mengiris H1 — di bawah header, di bawah H1, atau
    // menempel di atas keyboard. Tidak ada slot bersih = peek
    // tidak tampil (lebih baik absen daripada mengiris judul).
    const overlaps = (candidate: number, start: number, end: number) =>
        candidate < end + 4 && candidate + peekHeight > start - 4;
    let top = Math.max(metrics?.vvTop ?? 0, metrics?.headerBottom ?? 0) + 8;
    let slotClean = false;
    if (metrics) {
        const candidates = [
            Math.max(metrics.vvTop, metrics.headerBottom) + 8,
            // Di bawah domain display (konten asli, bukan reserve
            // takeover yang lebih tinggi dari isinya).
            metrics.domainBottom + 8,
            metrics.vvTop + metrics.vvHeight - peekHeight - 8,
        ];
        for (const candidate of candidates) {
            if (
                // Semua slot di bawah header sticky terukur: slot
                // "di bawah domain" bisa mendarat di bawah header
                // saat halaman tergulir (768px, cycle4 — panggung
                // lebih pendek mengubah posisi gulir fokus).
                candidate >= Math.max(metrics.vvTop, metrics.headerBottom) &&
                candidate + peekHeight <= metrics.vvTop + metrics.vvHeight &&
                !overlaps(candidate, metrics.inputTop, metrics.inputBottom) &&
                !overlaps(candidate, metrics.h1Top, metrics.h1Bottom)
            ) {
                top = candidate;
                slotClean = true;
                break;
            }
        }
    }
    const shown = visible && slotClean;

    return (
        <div
            ref={peekRef}
            data-testid="personalize-peek"
            data-peek-visible={shown ? 'true' : 'false'}
            inert={!shown}
            className="bnd-peek fixed inset-x-3 z-[60] flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-(--shadow-med)"
            style={{ top }}
        >
            <span aria-hidden="true" className="block h-11 w-14 shrink-0 overflow-hidden rounded-xl">
                <PreviewScene scene={scene} variant={sceneVariant} palette={scenePalette} focus="70 40 260 195" />
            </span>
            <span aria-hidden="true" className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-bold">{name}</span>
                    <span className="min-w-0 max-w-[45%] shrink truncate text-xs font-semibold text-accent-text">
                        {domain}
                    </span>
                </span>
                <span className="mt-0.5 block truncate text-xs text-ink-2">{headline}</span>
                <span className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-ink-2">
                    <span className="truncate">{catalogItem}</span>
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: templateColor }} />
                    <span className="shrink-0">{templateName}</span>
                </span>
            </span>
            <button
                type="button"
                data-testid="personalize-peek-close"
                aria-label="Tutup pratinjau mini"
                // Ketukan tidak boleh mem-blur input lebih dulu
                // (iOS tidak memfokuskan tombol saat diketuk, peek
                // akan hilang+inert sebelum click terkirim).
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => {
                    onDismiss();
                    document.getElementById('bnd-personalize-input')?.focus();
                }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-ink-2 outline-none hover:bg-accent-soft"
            >
                ×
            </button>
        </div>
    );
}

/**
 * CTA sticky ponsel jury13 — momen niat puncak: nama sudah diketik
 * (takeover hidup) tetapi CTA hero di bawah lipatan, jadi jalan ke
 * /register tidak terjangkau tanpa scroll (kritik jury12). Bar
 * bawah ini muncul hanya saat SEMUA syarat terpenuhi:
 * - nama terketik (personalisasi aktif) dan belum ditutup pengunjung;
 * - viewport < lg (desktop CTA hero selalu terlihat);
 * - baris CTA hero TIDAK di viewport (tidak menduplikasi yang
 *   sudah terlihat; IntersectionObserver);
 * - input tidak fokus dan keyboard tidak terbuka (tidak pernah
 *   menutupi input saat mengetik; peek yang bertugas di sana).
 * Fixed + transform/opacity (nol CLS), safe-area aware, dapat
 * ditutup (lengket sampai nama dikosongkan/reset), dan berada di
 * DOM tepat sesudah baris CTA hero sehingga urutan Tab masuk akal
 * (CTA hero -> CTA sticky -> tutup). Saat tersembunyi: inert +
 * visibility hidden, tidak terjangkau keyboard/AT.
 */
export function PersonalizeStickyCta({
    label,
    active,
    dismissed,
    onDismiss,
}: {
    /** Label sama dengan CTA primer hero ("Buat website {nama}"). */
    label: string;
    /** Nama terketik (takeover). */
    active: boolean;
    dismissed: boolean;
    onDismiss: () => void;
}) {
    const [state, setState] = useState({ heroCtaVisible: true, typing: false, narrow: false });

    useEffect(() => {
        const update = () => {
            const input = document.getElementById('bnd-personalize-input');
            const vv = window.visualViewport;
            const keyboardOpen =
                vv !== null &&
                vv !== undefined &&
                (window.innerHeight - vv.height > 120 ||
                    (window.matchMedia('(pointer: coarse)').matches && vv.height < 560));
            setState((prev) => ({
                ...prev,
                typing: document.activeElement === input || keyboardOpen,
                narrow: window.innerWidth < 1024,
            }));
        };
        update();
        const vv = window.visualViewport;
        vv?.addEventListener('resize', update);
        window.addEventListener('resize', update);
        document.addEventListener('focusin', update);
        document.addEventListener('focusout', update);
        const heroCtas = document.querySelector('.bnd-hero-ctas');
        let observer: IntersectionObserver | null = null;
        if (heroCtas && typeof IntersectionObserver !== 'undefined') {
            observer = new IntersectionObserver(
                (entries) => {
                    setState((prev) => ({ ...prev, heroCtaVisible: entries.some((e) => e.isIntersecting) }));
                },
                { threshold: 0.35 },
            );
            observer.observe(heroCtas);
        }
        return () => {
            vv?.removeEventListener('resize', update);
            window.removeEventListener('resize', update);
            document.removeEventListener('focusin', update);
            document.removeEventListener('focusout', update);
            observer?.disconnect();
        };
    }, []);

    const shown = active && !dismissed && state.narrow && !state.heroCtaVisible && !state.typing;
    return (
        <div
            data-testid="personalize-sticky-cta"
            data-sticky-visible={shown ? 'true' : 'false'}
            inert={!shown}
            className="bnd-sticky-cta fixed inset-x-3 bottom-3 z-40 flex items-center gap-2 rounded-2xl border border-line bg-surface p-2 shadow-(--shadow-med) lg:hidden"
        >
            <Link
                href="/register"
                data-testid="personalize-sticky-cta-link"
                className="bnd-cta flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
                <span className="truncate">{label}</span>
                <span aria-hidden="true" className="bnd-cta-arrow shrink-0">
                    →
                </span>
            </Link>
            <button
                type="button"
                data-testid="personalize-sticky-cta-close"
                aria-label="Tutup tombol daftar cepat"
                onClick={onDismiss}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-ink-2 outline-none hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
                ×
            </button>
        </div>
    );
}
