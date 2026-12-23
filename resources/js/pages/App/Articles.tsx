import { useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Table, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppLayout from '../../layouts/AppLayout';
import { useAppToast, useConfirm } from '../../lib/toast';
import type { BndArticle, BndEntitlement, BndTenant } from '../../types';

type Props = {
    tenant: BndTenant;
    articles: BndArticle[];
    entitlement: BndEntitlement;
};

function formatDate(value: string | null): string {
    return value ? value.slice(0, 10) : '—';
}

export default function Articles({ tenant, articles, entitlement }: Props) {
    const canEdit = entitlement.can_edit;
    const quota = entitlement.quotas.find((item) => item.key === 'articles');
    const quotaFull = quota ? quota.used >= quota.limit : false;
    const confirm = useConfirm();
    const toast = useAppToast();
    const [editing, setEditing] = useState<BndArticle | null>(null);

    const form = useForm({
        title: '',
        slug: '',
        excerpt: '',
        body: '',
        meta_title: '',
        meta_description: '',
        is_published: false,
        image: null as File | null,
    });

    function resetForm() {
        setEditing(null);
        form.reset();
        form.clearErrors();
    }

    function startEdit(article: BndArticle) {
        setEditing(article);
        form.setData({
            title: article.title,
            slug: article.slug,
            excerpt: article.excerpt ?? '',
            body: article.body,
            meta_title: article.meta_title ?? '',
            meta_description: article.meta_description ?? '',
            is_published: article.is_published,
            image: null,
        });
        form.clearErrors();
    }

    function submit() {
        if (!canEdit) {
            toast.warning('Langganan tidak aktif', 'Perpanjang langganan untuk mengedit konten.');
            return;
        }
        if (!editing && quotaFull) {
            toast.warning(
                'Kuota tercapai',
                `Kuota ${quota?.label.toLowerCase() ?? 'konten'} paket Anda sudah penuh. Tambah add-on atau naik paket untuk menambah.`,
            );
            return;
        }
        const url = editing ? `/app/konten/artikel/${editing.id}` : '/app/konten/artikel';
        form.post(url, { forceFormData: true, preserveScroll: true, onSuccess: () => resetForm() });
    }

    async function destroy(article: BndArticle) {
        const ok = await confirm({
            title: 'Hapus Artikel?',
            description: `Artikel "${article.title}" akan dihapus dari website Anda. Tindakan ini tidak dapat dibatalkan.`,
            actionLabel: 'Hapus Artikel',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/app/konten/artikel/${article.id}`, { preserveScroll: true });
    }

    return (
        <AppLayout title="Artikel">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <Heading level={1}>Artikel</Heading>
                    <Text type="body" color="secondary">
                        Artikel dan berita {tenant.company_name} untuk pengunjung dan SEO website.
                    </Text>
                </VStack>
                <Button label="Pratinjau Website" variant="secondary" href="/app/pratinjau" as={Link} />
            </HStack>

            {!canEdit && (
                <Banner
                    status="warning"
                    title="Langganan tidak aktif"
                    description="Artikel hanya dapat diubah saat langganan aktif."
                    endContent={<Button label="Perpanjang Langganan" size="sm" href="/app/langganan" as={Link} />}
                />
            )}

            <Card padding={5}>
                <VStack gap={4}>
                    <VStack gap={1}>
                        <Heading level={3}>{editing ? `Edit Artikel: ${editing.title}` : 'Tulis Artikel Baru'}</Heading>
                        {quota && (
                            <VStack gap={1}>
                                <Text type="supporting" color="secondary">
                                    Kuota {quota.label}: terpakai {quota.used} dari {quota.limit}
                                    {quotaFull ? ' — kuota penuh.' : ''}
                                </Text>
                                <ProgressBar
                                    label={`Kuota ${quota.label}`}
                                    value={quota.used}
                                    max={Math.max(quota.limit, 1)}
                                    variant={quotaFull ? 'warning' : 'accent'}
                                />
                            </VStack>
                        )}
                    </VStack>
                    <Grid columns={{ minWidth: 240, max: 2 }} gap={5}>
                        <TextInput
                            label="Judul Artikel"
                            value={form.data.title}
                            onChange={(value) => form.setData('title', value)}
                            placeholder="Tips Memilih Jasa Konstruksi Terpercaya"
                            isRequired
                            isDisabled={!canEdit}
                            status={form.errors.title ? { type: 'error', message: form.errors.title } : undefined}
                        />
                        <TextInput
                            label="Slug"
                            value={form.data.slug}
                            onChange={(value) => form.setData('slug', value)}
                            placeholder="tips-memilih-jasa-konstruksi"
                            description="Kosongkan untuk dibuat otomatis dari judul."
                            isOptional
                            isDisabled={!canEdit}
                            status={form.errors.slug ? { type: 'error', message: form.errors.slug } : undefined}
                        />
                    </Grid>
                    <TextArea
                        label="Ringkasan (Excerpt)"
                        value={form.data.excerpt}
                        onChange={(value) => form.setData('excerpt', value)}
                        placeholder="Ringkasan singkat yang tampil di daftar artikel."
                        rows={2}
                        isOptional
                        isDisabled={!canEdit}
                        status={form.errors.excerpt ? { type: 'error', message: form.errors.excerpt } : undefined}
                    />
                    <TextArea
                        label="Isi Artikel"
                        value={form.data.body}
                        onChange={(value) => form.setData('body', value)}
                        placeholder="Tulis isi artikel di sini. Pisahkan paragraf dengan baris kosong."
                        rows={10}
                        isRequired
                        isDisabled={!canEdit}
                        status={form.errors.body ? { type: 'error', message: form.errors.body } : undefined}
                    />
                    {editing?.image_url && (
                        <img
                            src={editing.image_url}
                            alt={editing.title}
                            className="h-28 w-48 rounded-xl border border-line object-cover"
                        />
                    )}
                    <Grid columns={{ minWidth: 240, max: 2 }} gap={5} align="start">
                        <FileInput
                            label="Gambar Sampul Artikel"
                            value={form.data.image}
                            onChange={(files) => form.setData('image', files instanceof File ? files : null)}
                            accept="image/*"
                            isOptional
                            isDisabled={!canEdit}
                            status={form.errors.image ? { type: 'error', message: form.errors.image } : undefined}
                        />
                        <Switch
                            label="Terbitkan Artikel"
                            value={form.data.is_published}
                            onChange={(checked) => form.setData('is_published', checked)}
                            isDisabled={!canEdit}
                        />
                    </Grid>
                    <VStack gap={3}>
                        <Text type="body" weight="semibold">
                            SEO Artikel
                        </Text>
                        <Grid columns={{ minWidth: 240, max: 2 }} gap={5}>
                            <TextInput
                                label="Meta Title"
                                value={form.data.meta_title}
                                onChange={(value) => form.setData('meta_title', value)}
                                placeholder="Judul untuk hasil pencarian Google"
                                isOptional
                                isDisabled={!canEdit}
                                status={
                                    form.errors.meta_title
                                        ? { type: 'error', message: form.errors.meta_title }
                                        : undefined
                                }
                            />
                            <TextArea
                                label="Meta Description"
                                value={form.data.meta_description}
                                onChange={(value) => form.setData('meta_description', value)}
                                placeholder="Ringkasan untuk hasil pencarian (maks. 160 karakter ideal)."
                                rows={2}
                                isOptional
                                isDisabled={!canEdit}
                                status={
                                    form.errors.meta_description
                                        ? { type: 'error', message: form.errors.meta_description }
                                        : undefined
                                }
                            />
                        </Grid>
                    </VStack>
                    <HStack gap={2} wrap="wrap" vAlign="center">
                        <Button
                            label={editing ? 'Simpan Artikel' : 'Simpan Artikel Baru'}
                            variant="primary"
                            isLoading={form.processing}
                            onClick={submit}
                        />
                        {editing && <Button label="Batal Edit" variant="secondary" onClick={resetForm} />}
                        {!editing && quotaFull && (
                            <Text type="supporting" color="secondary">
                                Kuota artikel penuh. Tambah add-on kuota di menu Langganan &amp; Tagihan.
                            </Text>
                        )}
                    </HStack>
                </VStack>
            </Card>

            <Card padding={0}>
                <VStack gap={0}>
                    <VStack gap={1} padding={6}>
                        <Heading level={3}>Daftar Artikel</Heading>
                    </VStack>
                    <VStack gap={0} className="overflow-x-auto">
                        <Table
                            data={articles}
                            idKey="id"
                            hasHover
                            emptyState={
                                <EmptyState
                                    title="Belum ada artikel"
                                    description="Tulis artikel pertama Anda di atas."
                                />
                            }
                            columns={[
                                {
                                    key: 'article',
                                    header: 'ARTIKEL',
                                    width: proportional(1, { minWidth: 128 }),
                                    renderCell: (row: BndArticle) => (
                                        <HStack gap={3} vAlign="center">
                                            {row.image_url && (
                                                <img
                                                    src={row.image_url}
                                                    alt={row.title}
                                                    className="h-12 w-16 shrink-0 rounded-lg border border-line object-cover"
                                                />
                                            )}
                                            <VStack gap={0}>
                                                <Text type="body" weight="semibold">
                                                    {row.title}
                                                </Text>
                                                <Text type="supporting" color="secondary">
                                                    /{row.slug}
                                                    {row.excerpt ? ` · ${row.excerpt}` : ''}
                                                </Text>
                                            </VStack>
                                        </HStack>
                                    ),
                                },
                                {
                                    key: 'status',
                                    header: 'STATUS',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndArticle) => (
                                        <Badge
                                            label={row.is_published ? 'Terbit' : 'Draf'}
                                            variant={row.is_published ? 'success' : 'neutral'}
                                        />
                                    ),
                                },
                                {
                                    key: 'date',
                                    header: 'TANGGAL',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndArticle) => formatDate(row.published_at ?? row.created_at),
                                },
                                {
                                    key: 'aksi',
                                    header: 'AKSI',
                                    width: proportional(1, { minWidth: 170 }),
                                    renderCell: (row: BndArticle) => (
                                        <HStack gap={2} wrap="wrap">
                                            <Button
                                                label="Edit"
                                                size="sm"
                                                variant="secondary"
                                                isDisabled={!canEdit}
                                                onClick={() => startEdit(row)}
                                            />
                                            <Button
                                                label="Hapus"
                                                size="sm"
                                                variant="destructive"
                                                isDisabled={!canEdit}
                                                onClick={() => void destroy(row)}
                                            />
                                        </HStack>
                                    ),
                                },
                            ]}
                        />
                    </VStack>
                </VStack>
            </Card>
        </AppLayout>
    );
}
