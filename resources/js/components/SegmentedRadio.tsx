import { useRef, type KeyboardEvent, type ReactNode } from 'react';

export type SegmentedRadioOption = {
    value: string;
    label: string;
    icon?: ReactNode;
    /** Sembunyikan label visual; tetap jadi nama aksesibel (aria-label). */
    hideLabel?: boolean;
};

type Props = {
    label: string;
    value: string;
    onChange: (value: string) => void;
    options: SegmentedRadioOption[];
    size?: 'md' | 'lg';
    layout?: 'fill';
};

/**
 * Pengganti ringan SegmentedControl Astryx (diet JS): kontrol itu
 * menarik mesin gerak seleksi (spring/touch tracking) ke setiap rute
 * publik hanya untuk 2-4 pilihan. Komponen ini mempertahankan
 * semantik yang sama persis — radiogroup + radio, aria-checked,
 * roving tabindex, panah/Home/End memindah fokus sekaligus memilih
 * (pola APG), ring fokus --focus-outline-color — dan tampilan yang
 * sama dari token tema: rel --color-neutral, pil terpilih
 * --color-background-card, teks belum terpilih mengikuti override
 * tema segmented-control-item (lihat .bnd-segmented-item di app.css).
 * Yang hilang hanya animasi geser pilnya; pilihan berganti seketika.
 */
export default function SegmentedRadio({ label, value, onChange, options, size = 'md', layout }: Props) {
    const groupRef = useRef<HTMLDivElement>(null);
    const selectedIndex = options.findIndex((option) => option.value === value);
    const tabbableIndex = selectedIndex >= 0 ? selectedIndex : 0;

    const selectAt = (index: number) => {
        const next = options[(index + options.length) % options.length];
        if (!next) {
            return;
        }
        onChange(next.value);
        groupRef.current
            ?.querySelectorAll<HTMLButtonElement>('[role="radio"]')
            [(index + options.length) % options.length]?.focus();
    };

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const current = options.findIndex(
            (option) => option.value === (document.activeElement as HTMLElement | null)?.dataset.value,
        );
        const from = current >= 0 ? current : tabbableIndex;
        switch (event.key) {
            case 'ArrowRight':
            case 'ArrowDown':
                event.preventDefault();
                selectAt(from + 1);
                break;
            case 'ArrowLeft':
            case 'ArrowUp':
                event.preventDefault();
                selectAt(from - 1);
                break;
            case 'Home':
                event.preventDefault();
                selectAt(0);
                break;
            case 'End':
                event.preventDefault();
                selectAt(options.length - 1);
                break;
        }
    };

    return (
        <div
            ref={groupRef}
            role="radiogroup"
            aria-label={label}
            data-size={size}
            data-layout={layout}
            onKeyDown={onKeyDown}
            className={`items-center gap-[2px] rounded-xl bg-(--color-neutral) p-1 ${
                layout === 'fill' ? 'flex w-full' : 'inline-flex max-w-full'
            }`}
        >
            {options.map((option, index) => {
                const selected = option.value === value;
                return (
                    <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={option.hideLabel ? option.label : undefined}
                        data-value={option.value}
                        tabIndex={index === tabbableIndex ? 0 : -1}
                        onClick={() => onChange(option.value)}
                        className={`bnd-segmented-item flex items-center justify-center gap-1 rounded-lg px-4 text-base whitespace-nowrap outline-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-[3px] focus-visible:outline-(--focus-outline-color) ${
                            size === 'lg' ? 'h-9' : 'h-8'
                        } ${layout === 'fill' ? 'min-w-0 flex-1' : ''} ${
                            selected ? 'bg-card font-semibold text-ink' : 'font-medium'
                        }`}
                    >
                        {option.icon}
                        {option.hideLabel ? null : <span className="truncate">{option.label}</span>}
                    </button>
                );
            })}
        </div>
    );
}
