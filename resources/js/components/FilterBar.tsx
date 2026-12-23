import { Link } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Toolbar } from '@astryxdesign/core/Toolbar';

export type FilterSelector = {
    label: string;
    value: string;
    placeholder: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
};

/**
 * Bar filter seragam untuk halaman daftar: pencarian memimpin,
 * selector menyusul, tombol Filter + Reset di kanan. Di ponsel
 * susunannya vertikal selebar layar (input tidak sempit dan tombol
 * tidak melayang di kanan dengan ruang kosong).
 */
export default function FilterBar({
    label,
    search,
    onSearchChange,
    searchPlaceholder,
    selectors = [],
    onApply,
    resetHref,
}: {
    label: string;
    search: string;
    onSearchChange: (value: string) => void;
    searchPlaceholder: string;
    selectors?: FilterSelector[];
    onApply: () => void;
    resetHref: string;
}) {
    const searchField = (
        <TextInput
            label="Cari"
            value={search}
            onChange={onSearchChange}
            onEnter={onApply}
            placeholder={searchPlaceholder}
        />
    );
    const selectorFields = selectors.map((selector) => (
        <Selector
            key={selector.label}
            label={selector.label}
            value={selector.value || null}
            hasClear
            placeholder={selector.placeholder}
            options={selector.options}
            onChange={(value) => selector.onChange(value ?? '')}
        />
    ));

    return (
        <>
            {/* Ponsel: vertikal full-width. */}
            <VStack gap={3} className="sm:hidden">
                {searchField}
                {selectorFields}
                <HStack gap={2}>
                    <Button label="Reset" variant="secondary" href={resetHref} as={Link} width="100%" />
                    <Button label="Filter" onClick={onApply} width="100%" />
                </HStack>
            </VStack>

            {/* sm ke atas: satu baris toolbar. */}
            <span className="hidden sm:contents">
                <Toolbar
                    label={label}
                    size="sm"
                    startContent={
                        <HStack gap={2} wrap="wrap" vAlign="end">
                            {searchField}
                            {selectorFields}
                        </HStack>
                    }
                    endContent={
                        <HStack gap={2} vAlign="center">
                            <Button label="Reset" variant="ghost" href={resetHref} as={Link} />
                            <Button label="Filter" onClick={onApply} />
                        </HStack>
                    }
                />
            </span>
        </>
    );
}
