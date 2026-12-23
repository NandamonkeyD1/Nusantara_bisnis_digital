import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Dialog } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import PageHeader from '../../components/PageHeader';
import SectionBlock from '../../components/SectionBlock';
import StatusText from '../../components/StatusText';
import AppLayout from '../../layouts/AppLayout';
import { useConfirm } from '../../lib/toast';
import type { BndTemplate } from '../../types';

type Props = { templates: BndTemplate[] };

type FormData = {
    name: string;
    description: string;
    tier: string;
    default_primary_color: string;
    default_secondary_color: string;
    is_active: boolean;
    sort_order: number | null;
};

const EMPTY_FORM: FormData = {
    name: '',
    description: '',
    tier: 'standard',
    default_primary_color: '#1877F2',
    default_secondary_color: '#0082FB',
    is_active: true,
    sort_order: 0,
};

function Swatch({ color, label }: { color: string; label: string }) {
    return (
        <HStack gap={2} vAlign="center">
            <span
                className="inline-block h-6 w-6 shrink-0 rounded-md border border-line"
                style={{ backgroundColor: color }}
            />
            <VStack gap={0}>
                <Text type="supporting" color="secondary">
                    {label}
                </Text>
                <Text type="body">{color}</Text>
            </VStack>
        </HStack>
    );
}

export default function Templates({ templates }: Props) {
    const form = useForm<FormData>({ ...EMPTY_FORM });
    const [editing, setEditing] = useState<BndTemplate | null>(null);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const confirm = useConfirm();

    function openCreate() {
        setEditing(null);
        form.setData({ ...EMPTY_FORM });
        form.clearErrors();
        setIsFormOpen(true);
    }

    function openEdit(template: BndTemplate) {
        setEditing(template);
        form.setData({
            name: template.name,
            description: template.description ?? '',
            tier: template.tier,
            default_primary_color: template.default_primary_color,
            default_secondary_color: template.default_secondary_color,
            is_active: template.is_active,
            sort_order: null,
        });
        form.clearErrors();
        setIsFormOpen(true);
    }

    function submit() {
        const options = { onSuccess: () => setIsFormOpen(false) };
        if (editing) {
            form.post(`/superadmin/templates/${editing.id}`, options);
        } else {
            form.post('/superadmin/templates', options);
        }
    }

    async function deactivate(template: BndTemplate) {
        const ok = await confirm({
            title: 'Nonaktifkan Template?',
            description: `Template "${template.name}" akan dinonaktifkan dan tidak lagi dapat dipilih tenant baru.`,
            actionLabel: 'Nonaktifkan',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/superadmin/templates/${template.id}`, { preserveScroll: true });
    }

    return (
        <AppLayout title="Kelola Template">
            <PageHeader
                title="Template Website"
                description="Template yang dapat dipilih tenant sesuai tier paketnya."
                actions={<Button label="Tambah Template" onClick={openCreate} />}
            />

            <SectionBlock title="Daftar Template" description={`${templates.length} template terdaftar.`}>
                <Table
                    data={templates}
                    idKey="id"
                    hasHover
                    density="balanced"
                    emptyState={<EmptyState title="Belum ada template." isCompact />}
                    columns={[
                        {
                            key: 'template',
                            header: 'TEMPLATE',
                            width: proportional(1.4, { minWidth: 240 }),
                            renderCell: (row: BndTemplate) => (
                                <VStack gap={0}>
                                    <Text type="body" weight="semibold">
                                        {row.name}
                                    </Text>
                                    <Text type="supporting" color="secondary">
                                        {row.slug}
                                        {row.description ? ` · ${row.description}` : ''}
                                    </Text>
                                </VStack>
                            ),
                        },
                        {
                            key: 'tier',
                            header: 'TIER',
                            width: proportional(1, { minWidth: 110 }),
                            renderCell: (row: BndTemplate) => <Badge label={row.tier_label} variant="info" />,
                        },
                        {
                            key: 'warna',
                            header: 'WARNA DEFAULT',
                            width: proportional(1, { minWidth: 170 }),
                            renderCell: (row: BndTemplate) => (
                                <HStack gap={3} wrap="wrap">
                                    <Swatch color={row.default_primary_color} label="Utama" />
                                    <Swatch color={row.default_secondary_color} label="Sekunder" />
                                </HStack>
                            ),
                        },
                        {
                            key: 'status',
                            header: 'STATUS',
                            width: proportional(1, { minWidth: 150 }),
                            renderCell: (row: BndTemplate) =>
                                row.is_active ? (
                                    <StatusText label="Aktif" tone="success" />
                                ) : (
                                    <StatusText label="Nonaktif" tone="neutral" />
                                ),
                        },
                        {
                            key: 'aksi',
                            header: 'AKSI',
                            width: proportional(1, { minWidth: 170 }),
                            renderCell: (row: BndTemplate) => (
                                <HStack gap={2}>
                                    <Button label="Edit" size="sm" variant="secondary" onClick={() => openEdit(row)} />
                                    {row.is_active && (
                                        <Button
                                            label="Nonaktifkan"
                                            size="sm"
                                            variant="destructive"
                                            onClick={() => void deactivate(row)}
                                        />
                                    )}
                                </HStack>
                            ),
                        },
                    ]}
                />
            </SectionBlock>

            <Dialog
                isOpen={isFormOpen}
                onOpenChange={(open) => setIsFormOpen(open)}
                purpose="form"
                width={620}
                maxHeight="88dvh"
            >
                <VStack gap={4} padding={4}>
                    <Heading level={3}>{editing ? `Edit Template: ${editing.name}` : 'Tambah Template'}</Heading>

                    <TextInput
                        label="NAMA TEMPLATE"
                        value={form.data.name}
                        onChange={(value) => form.setData('name', value)}
                        status={form.errors.name ? { type: 'error', message: form.errors.name } : undefined}
                    />
                    <TextArea
                        label="DESKRIPSI"
                        value={form.data.description}
                        onChange={(value) => form.setData('description', value)}
                        rows={2}
                        status={
                            form.errors.description ? { type: 'error', message: form.errors.description } : undefined
                        }
                    />

                    <Selector
                        label="TIER TEMPLATE"
                        value={form.data.tier}
                        placeholder="Pilih tier"
                        options={[
                            { value: 'standard', label: 'Standar' },
                            { value: 'business', label: 'Bisnis' },
                            { value: 'premium', label: 'Premium' },
                        ]}
                        onChange={(value) => form.setData('tier', value ?? 'standard')}
                        status={form.errors.tier ? { type: 'error', message: form.errors.tier } : undefined}
                    />

                    <Grid columns={{ minWidth: 220, max: 2 }} gap={5}>
                        <VStack gap={2}>
                            <TextInput
                                label="WARNA UTAMA (#RRGGBB)"
                                value={form.data.default_primary_color}
                                onChange={(value) => form.setData('default_primary_color', value)}
                                placeholder="#1877F2"
                                status={
                                    form.errors.default_primary_color
                                        ? { type: 'error', message: form.errors.default_primary_color }
                                        : undefined
                                }
                            />
                            <Swatch color={form.data.default_primary_color} label="Pratinjau" />
                        </VStack>
                        <VStack gap={2}>
                            <TextInput
                                label="WARNA SEKUNDER (#RRGGBB)"
                                value={form.data.default_secondary_color}
                                onChange={(value) => form.setData('default_secondary_color', value)}
                                placeholder="#0082FB"
                                status={
                                    form.errors.default_secondary_color
                                        ? { type: 'error', message: form.errors.default_secondary_color }
                                        : undefined
                                }
                            />
                            <Swatch color={form.data.default_secondary_color} label="Pratinjau" />
                        </VStack>
                    </Grid>

                    <Grid columns={{ minWidth: 200, max: 2 }} gap={5}>
                        <CheckboxInput
                            label="Template aktif"
                            value={form.data.is_active}
                            onChange={(checked) => form.setData('is_active', checked === true)}
                        />
                        <NumberInput
                            label="URUTAN TAMPIL"
                            min={0}
                            value={form.data.sort_order}
                            onChange={(value) => form.setData('sort_order', value)}
                            placeholder={editing ? 'Kosongkan untuk mempertahankan' : '0'}
                        />
                    </Grid>

                    <HStack gap={2}>
                        <Button label="Simpan Template" onClick={submit} isLoading={form.processing} />
                        <Button label="Batal" variant="secondary" onClick={() => setIsFormOpen(false)} />
                    </HStack>
                </VStack>
            </Dialog>
        </AppLayout>
    );
}
