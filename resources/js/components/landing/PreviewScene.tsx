/**
 * Jury13 — imagery pratinjau yang selesai ("finish the skin").
 *
 * Kritik jury12: blok foto pratinjau adalah gradien placeholder +
 * sintaks kurung `[ Kopi Senja — Semarang ]`, jadi mock terbaca
 * sebagai wireframe, bukan website jadi. Tidak ada foto per jenis
 * usaha di repo/seed DB (satu-satunya aset foto adalah
 * public/images/novadex-hero.png 2,0MB yang tidak terpakai), dan
 * pipeline varian gambar 480/800/1200 (src/services/images.rs)
 * melayani unggahan tenant, bukan aset landing — menanam 5 jenis ×
 * 3 template foto raster berarti 15 aset + transfer per jenis saat
 * personalisasi berganti (melawan plafon JS/transfer REG-JURY9 dan
 * LCP). Keputusan: adegan ilustrasi SVG yang digambar tangan per
 * jenis usaha (kuliner/kopi/bengkel/salon/klinik/toko), diwarnai
 * palet template yang sama dengan mock-nya, dengan tiga perlakuan
 * bahasa template — Corporate bersih terbingkai, Minimalist
 * line-art editorial di atas bone, Creative poster berani di atas
 * tanah deep + halftone. Nol request jaringan, nol CLS (kotak
 * aspect-ratio yang sama), tajam di semua ukuran, dan warna
 * mengikuti warna template dari DB (fully-dynamic: SA mengganti
 * warna template, adegan ikut berubah).
 *
 * Adegan adalah gambar di dalam mock aria-hidden; permukaan
 * pemakai menyediakan ringkasan sr-only. `data-scene` adalah
 * kontrak REG-JURY13 (imagery cocok dengan jenis terpilih).
 */
import type { ReactNode } from 'react';

export type PreviewSceneKind = 'kuliner' | 'kopi' | 'bengkel' | 'salon' | 'klinik' | 'toko';
export type PreviewSceneVariant = 'corporate' | 'minimalist' | 'creative';

export type ScenePalette = {
    primary: string;
    secondary: string;
    primaryDark: string;
    primaryDeep: string;
    tint: string;
};

// Cermin konstanta permukaan mock di TemplateMock (INK/PAPER/BONE):
// mock adalah gambar website tenant yang terang di kedua tema.
const INK = '#17150F';
const PAPER = '#FFFFFF';
const BONE = '#F4F1EA';

type Roles = {
    ground: string;
    disc: string;
    discOpacity: number;
    main: string;
    accent: string;
    deep: string;
    paper: string;
    soft: string;
    line: string;
    lineWidth: number;
};

function rolesFor(variant: PreviewSceneVariant, palette: ScenePalette): Roles {
    if (variant === 'minimalist') {
        // Editorial line-art: garis tinta di atas bone, satu isian
        // aksen primer — bukan versi pudar dari Corporate.
        return {
            ground: BONE,
            disc: PAPER,
            discOpacity: 1,
            main: PAPER,
            accent: palette.primary,
            deep: INK,
            paper: PAPER,
            soft: 'rgba(23,21,15,0.08)',
            line: INK,
            lineWidth: 5,
        };
    }
    if (variant === 'creative') {
        // Poster: tanah deep, subjek kertas + aksen sekunder,
        // halftone di sudut (digambar di komponen).
        return {
            ground: palette.primaryDeep,
            disc: palette.secondary,
            discOpacity: 0.9,
            main: PAPER,
            accent: palette.secondary,
            deep: INK,
            paper: PAPER,
            soft: 'rgba(255,255,255,0.22)',
            line: 'none',
            lineWidth: 0,
        };
    }
    // Corporate: tanah tint terang, subjek warna primer, aksen
    // sekunder — grid tepercaya yang sama dengan mock-nya.
    return {
        ground: palette.tint,
        // Cakram primer pudar (cycle4): primer jenuh penuh terbaca
        // bola biru pekat yang menyaingi subjek; 0,32 di atas tint
        // jadi matahari pucat, subjek tetap yang paling tegas.
        disc: palette.primary,
        discOpacity: 0.32,
        main: palette.primary,
        accent: palette.secondary,
        deep: palette.primaryDeep,
        paper: PAPER,
        soft: 'rgba(255,255,255,0.6)',
        line: 'none',
        lineWidth: 0,
    };
}

/** Pita tanah + cakram matahari/bulan bersama semua adegan. */
function Backdrop({ r, variant }: { r: Roles; variant: PreviewSceneVariant }) {
    return (
        <>
            <rect width="400" height="300" fill={r.ground} />
            <circle
                cx="322"
                cy="62"
                r="30"
                fill={r.disc}
                fillOpacity={r.discOpacity}
                stroke={r.line}
                strokeWidth={r.lineWidth}
            />
            <circle cx="322" cy="62" r="46" fill="none" stroke={r.soft} strokeWidth="10" />
            <path d="M0 248 Q110 226 220 244 T400 238 V300 H0 Z" fill={r.soft} />
            {variant === 'creative' && (
                <g fill="rgba(255,255,255,0.35)">
                    {[0, 1, 2, 3].map((row) =>
                        [0, 1, 2, 3, 4].map((col) => (
                            <circle key={`${row}-${col}`} cx={18 + col * 17} cy={20 + row * 17} r={3.4 - row * 0.5} />
                        )),
                    )}
                </g>
            )}
        </>
    );
}

function Steam({ r, x, y }: { r: Roles; x: number; y: number }) {
    return (
        <g fill="none" stroke={r.deep} strokeWidth="6" strokeLinecap="round" opacity="0.55">
            <path d={`M${x} ${y} c-8 -14 8 -20 0 -36`} />
            <path d={`M${x + 30} ${y} c-8 -14 8 -20 0 -36`} />
        </g>
    );
}

/** Warung: tenda garis, meja etalase, piring nasi mengepul. */
function KulinerScene({ r }: { r: Roles }) {
    return (
        <g stroke={r.line} strokeWidth={r.lineWidth} strokeLinejoin="round">
            {/* tiang + tenda bergaris */}
            <rect x="66" y="118" width="10" height="132" fill={r.deep} />
            <rect x="324" y="118" width="10" height="132" fill={r.deep} />
            <path
                d="M44 122 L78 66 H322 L356 122 Q338 140 320 122 Q302 140 284 122 Q266 140 248 122 Q230 140 212 122 Q194 140 176 122 Q158 140 140 122 Q122 140 104 122 Q86 140 68 122 Q54 136 44 122 Z"
                fill={r.main}
            />
            <path
                d="M118 66 L104 128 M182 66 L176 130 M246 66 L248 130 M306 66 L318 126"
                stroke={r.paper}
                strokeWidth="13"
                fill="none"
                opacity="0.85"
            />
            {/* lampu gantung */}
            <path d="M200 96 v22" stroke={r.deep} strokeWidth="5" />
            <path d="M182 140 a18 14 0 0 1 36 0 Z" fill={r.accent} />
            <circle cx="200" cy="146" r="7" fill={r.paper} stroke="none" />
            {/* etalase kaca + lauk */}
            <rect x="92" y="168" width="216" height="58" rx="8" fill={r.paper} />
            <rect x="92" y="168" width="216" height="16" rx="8" fill={r.soft} stroke="none" />
            <circle cx="132" cy="204" r="15" fill={r.accent} />
            <circle cx="182" cy="204" r="15" fill={r.main} />
            <circle cx="232" cy="204" r="15" fill={r.accent} />
            <circle cx="278" cy="204" r="15" fill={r.main} />
            {/* meja + piring mengepul di depan */}
            <rect x="76" y="226" width="248" height="14" rx="6" fill={r.deep} />
            <path d="M150 226 a50 20 0 0 0 100 0 Z" fill={r.paper} />
            <path d="M168 214 q32 -26 64 0 q-32 10 -64 0Z" fill={r.accent} stroke="none" />
            <Steam r={r} x={186} y={196} />
        </g>
    );
}

/** Kedai kopi: cangkir besar, uap, biji kopi, meja. */
function KopiScene({ r }: { r: Roles }) {
    return (
        <g stroke={r.line} strokeWidth={r.lineWidth} strokeLinejoin="round">
            <Steam r={r} x={172} y={108} />
            {/* cangkir */}
            <path d="M118 128 h150 l-14 104 a18 18 0 0 1 -18 16 h-86 a18 18 0 0 1 -18 -16 Z" fill={r.paper} />
            <path d="M268 146 q52 6 44 44 q-7 34 -52 32" fill="none" stroke={r.paper} strokeWidth="17" />
            <path d="M268 146 q52 6 44 44 q-7 34 -52 32" fill="none" stroke={r.line} strokeWidth={r.lineWidth} />
            <ellipse cx="193" cy="130" rx="75" ry="13" fill={r.deep} />
            <ellipse cx="193" cy="128" rx="52" ry="8" fill={r.accent} stroke="none" />
            {/* hati latte */}
            <path
                d="M193 196 c-22 -20 -44 -4 -36 14 c6 14 24 22 36 34 c12 -12 30 -20 36 -34 c8 -18 -14 -34 -36 -14Z"
                fill={r.main}
                stroke="none"
            />
            {/* tatakan + meja */}
            <ellipse cx="193" cy="262" rx="104" ry="15" fill={r.main} />
            <rect x="52" y="274" width="296" height="10" rx="5" fill={r.deep} />
            {/* biji kopi */}
            <g fill={r.deep} stroke="none">
                <ellipse cx="84" cy="252" rx="15" ry="20" transform="rotate(-24 84 252)" />
                <ellipse cx="312" cy="250" rx="15" ry="20" transform="rotate(20 312 250)" />
            </g>
            <path
                d="M78 236 q10 16 4 32 M318 234 q-10 16 -4 32"
                fill="none"
                stroke={r.paper}
                strokeWidth="4"
                strokeLinecap="round"
            />
        </g>
    );
}

/** Bengkel: motor berbodi, kunci inggris, roda gigi. */
function BengkelScene({ r }: { r: Roles }) {
    return (
        <g stroke={r.line} strokeWidth={r.lineWidth} strokeLinejoin="round" strokeLinecap="round">
            {/* roda gigi latar — aksen pudar agar terbaca di ketiga
                varian (soft putih hilang di atas tint Corporate) */}
            <g fill={r.accent} fillOpacity="0.3" stroke="none">
                <circle cx="82" cy="80" r="32" />
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                    <rect key={deg} x="74" y="36" width="16" height="20" rx="4" transform={`rotate(${deg} 82 80)`} />
                ))}
                <circle cx="82" cy="80" r="13" fill={r.ground} fillOpacity="1" />
            </g>
            {/* roda + sepatbor */}
            <circle cx="104" cy="240" r="38" fill="none" stroke={r.deep} strokeWidth="16" />
            <circle cx="298" cy="240" r="38" fill="none" stroke={r.deep} strokeWidth="16" />
            <path d="M62 226 a46 46 0 0 1 84 -14" fill="none" stroke={r.main} strokeWidth="11" />
            <path d="M256 224 a46 46 0 0 1 84 -12" fill="none" stroke={r.main} strokeWidth="11" />
            <circle cx="104" cy="240" r="11" fill={r.accent} />
            <circle cx="298" cy="240" r="11" fill={r.accent} />
            {/* bodi motor (cycle4: massa tangki + panel samping +
                blok mesin — rangka garis tipis sebelumnya terbaca
                sepeda di ukuran miniatur) */}
            <path d="M104 240 L150 176 L196 240 Z" fill={r.main} />
            <path d="M138 168 q52 -26 104 -12 l10 26 q-58 16 -110 6 Z" fill={r.main} />
            <path d="M150 188 h84 l14 40 h-84 Z" fill={r.main} />
            <rect x="176" y="212" width="52" height="34" rx="8" fill={r.deep} stroke="none" />
            <path d="M186 222 h32 M186 232 h32" stroke={r.paper} strokeWidth="5" fill="none" />
            {/* jok panjang + ekor */}
            <path d="M118 158 q44 -16 84 -10 l-4 16 q-42 6 -78 6 Z" fill={r.deep} stroke="none" />
            <path d="M104 240 L128 166" fill="none" stroke={r.main} strokeWidth="15" />
            {/* garpu depan miring + stang + lampu */}
            <path d="M298 240 L262 140" fill="none" stroke={r.main} strokeWidth="15" />
            <path d="M262 140 q24 -20 42 -10" fill="none" stroke={r.deep} strokeWidth="11" />
            <circle cx="288" cy="158" r="16" fill={r.accent} />
            <circle cx="288" cy="158" r="7" fill={r.paper} stroke="none" />
            {/* knalpot */}
            <path d="M196 256 h92 a11 11 0 0 0 0 -22 h-80 Z" fill={r.paper} />
            {/* kunci inggris melayang — utuh di dalam jendela crop
                galeri (sebelumnya terpotong tepi kanan) */}
            <g transform="rotate(24 326 86)">
                <path
                    d="M326 46 a21 21 0 1 0 15 35 l-6 44 a11 11 0 0 0 22 0 l-6 -44 a21 21 0 0 0 -9 -29 l-10 15 h-16 Z"
                    fill={r.accent}
                />
            </g>
            <rect x="40" y="282" width="320" height="9" rx="4.5" fill={r.deep} stroke="none" />
        </g>
    );
}

/** Salon: cermin lengkung, gunting, kursi, tanaman. */
function SalonScene({ r }: { r: Roles }) {
    return (
        <g stroke={r.line} strokeWidth={r.lineWidth} strokeLinejoin="round" strokeLinecap="round">
            {/* cermin lengkung */}
            <path d="M128 268 V128 a72 72 0 0 1 144 0 V268 Z" fill={r.paper} />
            <path d="M146 268 V132 a54 54 0 0 1 108 0 V268 Z" fill={r.soft} stroke="none" />
            <path d="M168 210 L232 116 M196 232 L252 150" stroke={r.paper} strokeWidth="13" opacity="0.9" />
            {/* siluet rambut di cermin */}
            <circle cx="200" cy="168" r="27" fill={r.main} stroke="none" />
            <path d="M162 252 q6 -52 38 -52 q32 0 38 52 Z" fill={r.main} stroke="none" />
            <path d="M173 156 q27 -34 54 0 q4 26 -8 40 q-19 -14 -38 0 q-12 -14 -8 -40Z" fill={r.deep} stroke="none" />
            {/* gunting */}
            <g transform="rotate(-18 316 196)">
                <circle cx="298" cy="238" r="16" fill="none" stroke={r.accent} strokeWidth="10" />
                <circle cx="336" cy="238" r="16" fill="none" stroke={r.accent} strokeWidth="10" />
                <path d="M306 226 L344 148 M328 226 L292 148" stroke={r.deep} strokeWidth="11" fill="none" />
                <circle cx="317" cy="198" r="7" fill={r.paper} />
            </g>
            {/* tanaman */}
            <path d="M76 268 l8 -44 h44 l8 44 Z" fill={r.accent} />
            <path
                d="M106 224 q-34 -30 -30 -66 q30 8 34 44 q4 -40 34 -52 q6 34 -22 56 q24 -16 44 -8 q-12 26 -42 30 Z"
                fill={r.main}
                stroke="none"
            />
            <rect x="52" y="268" width="296" height="10" rx="5" fill={r.deep} stroke="none" />
        </g>
    );
}

/** Klinik: perisai salib + garis denyut. */
function KlinikScene({ r }: { r: Roles }) {
    return (
        <g stroke={r.line} strokeWidth={r.lineWidth} strokeLinejoin="round" strokeLinecap="round">
            {/* perisai */}
            <path d="M200 44 L292 78 V158 q0 78 -92 118 q-92 -40 -92 -118 V78 Z" fill={r.paper} />
            <path d="M200 64 L272 90 V156 q0 64 -72 98 q-72 -34 -72 -98 V90 Z" fill={r.soft} stroke="none" />
            {/* salib */}
            <path d="M182 96 h36 v34 h34 v36 h-34 v34 h-36 v-34 h-34 v-36 h34 Z" fill={r.main} stroke="none" />
            {/* denyut melintasi perisai */}
            <path d="M52 222 h64 l14 -30 l22 52 l16 -22 h180" fill="none" stroke={r.accent} strokeWidth="11" />
            <circle cx="52" cy="222" r="9" fill={r.accent} stroke="none" />
            <circle cx="348" cy="222" r="9" fill={r.accent} stroke="none" />
            {/* kapsul + stetoskop simpul */}
            <g transform="rotate(-32 96 110)">
                <rect x="64" y="92" width="64" height="34" rx="17" fill={r.accent} />
                <path d="M96 92 h15 a17 17 0 0 1 0 34 h-15 Z" fill={r.paper} stroke="none" />
            </g>
            <circle cx="312" cy="104" r="20" fill="none" stroke={r.deep} strokeWidth="10" />
            <circle cx="312" cy="104" r="7" fill={r.main} stroke="none" />
        </g>
    );
}

/** Toko: etalase, tenda, rak sembako, tas belanja. */
function TokoScene({ r }: { r: Roles }) {
    return (
        <g stroke={r.line} strokeWidth={r.lineWidth} strokeLinejoin="round">
            {/* papan nama */}
            <rect x="96" y="52" width="208" height="42" rx="10" fill={r.deep} />
            <circle cx="126" cy="73" r="12" fill={r.accent} stroke="none" />
            <rect x="150" y="64" width="118" height="8" rx="4" fill={r.paper} stroke="none" />
            <rect x="150" y="78" width="78" height="8" rx="4" fill={r.soft} stroke="none" />
            {/* tenda */}
            <path
                d="M64 140 L86 102 H314 L336 140 Q318 156 300 140 Q282 156 264 140 Q246 156 228 140 Q210 156 192 140 Q174 156 156 140 Q138 156 120 140 Q102 156 84 140 Q72 152 64 140 Z"
                fill={r.main}
            />
            <path
                d="M140 102 L132 146 M200 102 V148 M260 102 L268 146"
                stroke={r.paper}
                strokeWidth="12"
                fill="none"
                opacity="0.85"
            />
            {/* etalase + rak */}
            <rect x="84" y="152" width="232" height="116" rx="8" fill={r.paper} />
            <rect x="84" y="202" width="232" height="9" fill={r.soft} stroke="none" />
            <g stroke="none">
                <rect x="104" y="168" width="30" height="34" rx="4" fill={r.accent} />
                <rect x="144" y="160" width="24" height="42" rx="9" fill={r.main} />
                <rect x="178" y="172" width="38" height="30" rx="4" fill={r.deep} />
                <rect x="226" y="162" width="24" height="40" rx="9" fill={r.accent} />
                <rect x="260" y="170" width="36" height="32" rx="4" fill={r.main} />
                <rect x="106" y="222" width="42" height="34" rx="4" fill={r.main} />
                <rect x="158" y="230" width="30" height="26" rx="4" fill={r.accent} />
                <circle cx="228" cy="240" r="17" fill={r.deep} />
                <rect x="258" y="222" width="38" height="34" rx="4" fill={r.accent} />
            </g>
            {/* tas belanja */}
            <path d="M318 214 h52 l-6 62 h-40 Z" fill={r.accent} />
            <path d="M330 214 a14 14 0 0 1 28 0" fill="none" stroke={r.deep} strokeWidth="8" />
            <circle cx="344" cy="244" r="11" fill={r.paper} stroke="none" />
            <rect x="52" y="268" width="296" height="10" rx="5" fill={r.deep} stroke="none" />
        </g>
    );
}

const SCENES: Record<PreviewSceneKind, (props: { r: Roles }) => ReactNode> = {
    kuliner: KulinerScene,
    kopi: KopiScene,
    bengkel: BengkelScene,
    salon: SalonScene,
    klinik: KlinikScene,
    toko: TokoScene,
};

export function sceneKindOf(value: string | undefined): PreviewSceneKind {
    return value && value in SCENES ? (value as PreviewSceneKind) : 'kuliner';
}

/**
 * Satu adegan pratinjau. Mengisi kotak pemakai (aspect-ratio diatur
 * pemakai, sama seperti blok foto lama) dengan slice-crop; `focus`
 * menggeser jendela viewBox untuk potongan galeri yang berbeda dari
 * adegan yang sama. Dekoratif di dalam mock aria-hidden.
 */
export default function PreviewScene({
    scene,
    variant,
    palette,
    focus,
    className,
}: {
    scene: PreviewSceneKind;
    variant: PreviewSceneVariant;
    palette: ScenePalette;
    /** Jendela viewBox alternatif, mis. "60 40 280 210" untuk crop galeri. */
    focus?: string;
    className?: string;
}) {
    const r = rolesFor(variant, palette);
    const Scene = SCENES[scene];
    return (
        <svg
            data-scene={scene}
            data-scene-variant={variant}
            viewBox={focus ?? '0 0 400 300'}
            preserveAspectRatio="xMidYMid slice"
            className={className ?? 'block h-full w-full'}
            aria-hidden="true"
            focusable="false"
        >
            <Backdrop r={r} variant={variant} />
            <g className="bnd-scene-subject">
                <Scene r={r} />
            </g>
        </svg>
    );
}
