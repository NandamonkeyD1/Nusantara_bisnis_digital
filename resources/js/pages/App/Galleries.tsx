import { useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { AspectRatio } from '@astryxdesign/core/AspectRatio';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppLayout from '../../layouts/AppLayout';
import { useAppToast, useConfirm } from '../../lib/toast';
import type { BndEntitlement, BndGallery, BndTenant } from '../../types';

type Props = {
    tenant: BndTenant;
    galleries: BndGallery[];
    entitlement: BndEntitlement;
};

export default function Galleries({ tenant, galleries, entitlement }: Props) {
    const canEdit = entitlement.can_edit;
    const quota = entitlement.quotas.find((item) => item.key === 'galleries');
    const quotaFull = quota ? quota.used >= quota.limit : false;
    const confirm = useConfirm();
    const toast = useAppToast();
    const [editing, setEditing] = useState<BndGallery | null>(null);

    const form = useForm({
        title: '',
        alt_text: '',
        image: null as File | null,
    });

    function resetForm() {
        setEditing(null);
        form.reset();
        form.clearErrors();
    }

    function startEdit(gallery: BndGallery) {
        setEditing(gallery);
        form.setData({
            title: gallery.title ?? '',
            alt_text: gallery.alt_text ?? '',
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
        if (!editing && !form.data.image) {
            toast.warning('Foto belum dipilih', 'Pilih foto terlebih dahulu untuk menambah galeri.');
            return;
        }
        const url = editing ? `/app/konten/galeri/${editing.id}` : '/app/konten/galeri';
        form.post(url, { forceFormData: true, preserveScroll: true, onSuccess: () => resetForm() });
    }

    const imageMissing = !editing && !form.data.image;

    async function destroy(gallery: BndGallery) {
        const name = gallery.title ?? gallery.alt_text;
        const ok = await confirm({
            title: 'Hapus Foto Galeri?',
            description: name
                ? `Foto "${name}" akan dihapus dari galeri website Anda. Tindakan ini tidak dapat dibatalkan.`
                : 'Foto galeri ini akan dihapus dari website Anda. Tindakan ini tidak dapat dibatalkan.',
            actionLabel: 'Hapus Foto',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/app/konten/galeri/${gallery.id}`, { preserveScroll: true });
    }

    return (
        <AppLayout title="Galeri">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <Heading level={1}>Galeri</Heading>
                    <Text type="body" color="secondary">
                        Foto-foto {tenant.company_name} yang ditampilkan di website.
                    </Text>
                </VStack>
                <Button label="Pratinjau Website" variant="secondary" href="/app/pratinjau" as={Link} />
            </HStack>

            {!canEdit && (
                <Banner
                    status="warning"
                    title="Langganan tidak aktif"
                    description="Galeri hanya dapat diubah saat langganan aktif."
                    endContent={<Button label="Perpanjang Langganan" size="sm" href="/app/langganan" as={Link} />}
                />
            )}

            <Card padding={5}>
                <VStack gap={4}>
                    <VStack gap={1}>
                        <Heading level={3}>{editing ? 'Edit Foto Galeri' : 'Tambah Foto Galeri'}</Heading>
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
                    {editing && (
                        <img
                            src={editing.image_url}
                            alt={editing.alt_text ?? editing.title ?? 'Foto galeri'}
                            className="h-32 w-48 rounded-xl border border-line object-cover"
                        />
                    )}
                    <FileInput
                        label="Foto"
                        value={form.data.image}
                        onChange={(files) => form.setData('image', files instanceof File ? files : null)}
                        accept="image/*"
                        description={
                            editing
                                ? 'Kosongkan untuk mempertahankan foto saat ini.'
                                : 'Foto wajib dipilih saat menambah galeri.'
                        }
                        isRequired={!editing}
                        isOptional={Boolean(editing)}
                        isDisabled={!canEdit}
                        status={form.errors.image ? { type: 'error', message: form.errors.image } : undefined}
                    />
                    <Grid columns={{ minWidth: 240, max: 2 }} gap={5}>
                        <TextInput
                            label="Judul Foto"
                            value={form.data.title}
                            onChange={(value) => form.setData('title', value)}
                            placeholder="Suasana kantor kami"
                            isOptional
                            isDisabled={!canEdit}
                            status={form.errors.title ? { type: 'error', message: form.errors.title } : undefined}
                        />
                        <TextInput
                            label="Teks Alternatif (Alt Text)"
                            value={form.data.alt_text}
                            onChange={(value) => form.setData('alt_text', value)}
                            placeholder="Deskripsi foto untuk aksesibilitas & SEO"
                            description="Membantu mesin pencari dan pembaca layar memahami foto."
                            isOptional
                            isDisabled={!canEdit}
                            status={form.errors.alt_text ? { type: 'error', message: form.errors.alt_text } : undefined}
                        />
                    </Grid>
                    <HStack gap={2} wrap="wrap" vAlign="center">
                        <Button
                            label={editing ? 'Simpan Foto' : 'Tambah Foto'}
                            variant="primary"
                            isLoading={form.processing}
                            onClick={submit}
                        />
                        {editing && <Button label="Batal Edit" variant="secondary" onClick={resetForm} />}
                        {!editing && quotaFull && (
                            <Text type="supporting" color="secondary">
                                Kuota galeri penuh. Tambah add-on kuota di menu Langganan &amp; Tagihan.
                            </Text>
                        )}
                        {!editing && !quotaFull && imageMissing && (
                            <Text type="supporting" color="secondary">
                                Pilih foto terlebih dahulu untuk menambah galeri.
                            </Text>
                        )}
                    </HStack>
                </VStack>
            </Card>

            <VStack gap={3}>
                <Heading level={3}>Foto Galeri ({galleries.length})</Heading>
                {galleries.length === 0 ? (
                    <EmptyState title="Belum ada foto" description="Tambahkan foto pertama Anda di atas." />
                ) : (
                    <Grid columns={{ minWidth: 220, max: 4 }} gap={5} align="start">
                        {galleries.map((gallery, index) => (
                            <Card key={gallery.id} padding={5}>
                                <VStack gap={3}>
                                    <AspectRatio ratio={4 / 3} fit="cover">
                                        <img
                                            src={gallery.image_url}
                                            alt={gallery.alt_text ?? gallery.title ?? 'Foto galeri'}
                                            className="rounded-lg border border-line object-cover"
                                        />
                                    </AspectRatio>
                                    <VStack gap={0}>
                                        <Text type="body" weight="semibold" maxLines={1}>
                                            {gallery.title ?? 'Tanpa judul'}
                                        </Text>
                                        {gallery.alt_text && (
                                            <Text type="supporting" color="secondary" maxLines={2}>
                                                {gallery.alt_text}
                                            </Text>
                                        )}
                                    </VStack>
                                    <HStack gap={2} wrap="wrap">
                                        <Button
                                            label="Edit"
                                            size="sm"
                                            variant="secondary"
                                            isDisabled={!canEdit}
                                            onClick={() => startEdit(gallery)}
                                        />
                                        <Button
                                            label="Naik"
                                            size="sm"
                                            variant="ghost"
                                            isDisabled={!canEdit || index <= 0}
                                            onClick={() =>
                                                router.post(
                                                    `/app/konten/galeri/${gallery.id}/move`,
                                                    { direction: 'up' },
                                                    { preserveScroll: true },
                                                )
                                            }
                                        />
                                        <Button
                                            label="Turun"
                                            size="sm"
                                            variant="ghost"
                                            isDisabled={!canEdit || index >= galleries.length - 1}
                                            onClick={() =>
                                                router.post(
                                                    `/app/konten/galeri/${gallery.id}/move`,
                                                    { direction: 'down' },
                                                    { preserveScroll: true },
                                                )
                                            }
                                        />
                                    </HStack>
                                    <Button
                                        label="Hapus"
                                        size="sm"
                                        variant="destructive"
                                        isDisabled={!canEdit}
                                        onClick={() => void destroy(gallery)}
                                    />
                                </VStack>
                            </Card>
                        ))}
                    </Grid>
                )}
            </VStack>
        </AppLayout>
    );
}
