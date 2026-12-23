import { HStack } from '@astryxdesign/core/Stack';

/**
 * Nusantara Bisnis Digital wordmark: logo pita biru/emas di atas ubin
 * putih membulat (kontras aman di latar terang, gelap, maupun panel
 * hero biru) di samping wordmark dengan aksen biru.
 * `tone="hero"` renders white text for blue bands.
 */
export default function BrandLogo({
    size = 'md',
    tone = 'default',
    compact = false,
}: {
    size?: 'md' | 'lg';
    tone?: 'default' | 'hero';
    compact?: boolean;
}) {
    const tile = size === 'lg' ? 'h-16 rounded-2xl px-2.5' : 'h-12 rounded-xl px-2 md:h-14';
    const img = size === 'lg' ? 'h-12' : 'h-10 md:h-12';
    const wordClass = tone === 'hero' ? 'text-on-hero' : 'text-ink';

    return (
        <HStack gap={2} vAlign="center">
            {/* alt membawa nama merek: nama tautan berasal dari kontennya
                sendiri, jadi teks terlihat selalu terkandung dalam nama
                aksesibel (label-content-name-mismatch). */}
            <span className={`flex shrink-0 items-center justify-center bg-white ring-1 ring-line ${tile}`}>
                {/* Varian kecil: tampil h-10/h-12 (lebar 52-63px), jadi
                    berkas 862px/269KB tidak pernah perlu dikirim
                    (diagnosis perf 15 Des 2026: logo ikut berebut
                    bandwidth LCP di setiap halaman platform).
                    w96=3,5KB (1x), w192=7KB (retina); sizes=64px
                    membuat browser memilih w96 di DPR1, w192 di DPR>=2. */}
                <img
                    src="/logo-nusantara-bisnis-digital-w96.png"
                    srcSet="/logo-nusantara-bisnis-digital-w96.png 96w, /logo-nusantara-bisnis-digital-w192.png 192w"
                    sizes="64px"
                    alt="Nusantara Bisnis Digital"
                    className={`w-auto ${img}`}
                    width={862}
                    height={660}
                />
            </span>
            <span
                className={`font-display font-bold leading-tight ${size === 'lg' ? 'text-xl' : 'text-base md:text-lg'} ${wordClass} ${compact ? 'hidden min-[560px]:inline' : ''}`}
            >
                Nusantara <span className={tone === 'hero' ? 'text-on-hero-2' : 'text-accent-text'}>Bisnis</span>{' '}
                Digital
            </span>
        </HStack>
    );
}
