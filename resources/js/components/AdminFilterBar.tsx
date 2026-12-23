import { router } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { Category, District } from '../types';

export type AdminFilters = {
    status: string;
    category: string;
    district: string;
    search: string;
    quality?: string;
};

type Props = {
    basePath: string;
    filters: AdminFilters;
    categories: Category[];
    districts: District[];
    statusOptions: { value: string; label: string }[];
    qualityOptions?: { value: string; label: string }[];
    onChange: (filters: AdminFilters) => void;
};

export default function AdminFilterBar({
    basePath,
    filters,
    categories,
    districts,
    statusOptions,
    qualityOptions,
    onChange,
}: Props) {
    function apply(next: AdminFilters) {
        onChange(next);
        const params: Record<string, string> = {};
        if (next.search) params.search = next.search;
        if (next.status) params.status = next.status;
        if (next.category) params.category = next.category;
        if (next.district) params.district = next.district;
        if (next.quality) params.quality = next.quality;
        router.get(basePath, params, { preserveState: true, preserveScroll: true });
    }

    return (
        <Card padding={5}>
            <VStack gap={3}>
                <HStack gap={3} wrap="wrap">
                    <div className="min-w-48 flex-1">
                        <TextInput
                            label="CARI"
                            value={filters.search}
                            onChange={(value) => onChange({ ...filters, search: value })}
                            onEnter={() => apply(filters)}
                            placeholder="Cari nama usaha..."
                        />
                    </div>
                    <div className="min-w-44">
                        <Selector
                            label="STATUS"
                            placeholder="Semua Status"
                            hasClear
                            options={statusOptions}
                            value={filters.status || null}
                            onChange={(value) => apply({ ...filters, status: value ?? '' })}
                        />
                    </div>
                    <div className="min-w-44">
                        <Selector
                            label="KATEGORI"
                            placeholder="Semua Kategori"
                            hasClear
                            options={categories.map((category) => ({
                                value: String(category.id),
                                label: category.nama_kategori,
                            }))}
                            value={filters.category || null}
                            onChange={(value) => apply({ ...filters, category: value ?? '' })}
                        />
                    </div>
                    <div className="min-w-44">
                        <Selector
                            label="KECAMATAN"
                            placeholder="Semua Kecamatan"
                            hasClear
                            options={districts.map((district) => ({
                                value: String(district.id),
                                label: district.nama_kecamatan,
                            }))}
                            value={filters.district || null}
                            onChange={(value) => apply({ ...filters, district: value ?? '' })}
                        />
                    </div>
                    {qualityOptions && (
                        <div className="min-w-44">
                            <Selector
                                label="KUALITAS"
                                placeholder="Semua Kualitas"
                                hasClear
                                options={qualityOptions}
                                value={filters.quality || null}
                                onChange={(value) => apply({ ...filters, quality: value ?? '' })}
                            />
                        </div>
                    )}
                </HStack>
                <HStack gap={2}>
                    <Button label="TERAPKAN FILTER" onClick={() => apply(filters)} />
                    <Button
                        label="RESET"
                        variant="secondary"
                        onClick={() => apply({ status: '', category: '', district: '', search: '', quality: '' })}
                    />
                </HStack>
            </VStack>
        </Card>
    );
}
