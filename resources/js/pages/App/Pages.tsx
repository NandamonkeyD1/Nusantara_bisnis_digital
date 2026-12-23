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
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import QuotaMeter from '../../components/QuotaMeter';
import AppLayout from '../../layouts/AppLayout';
import { useAppToast, useConfirm } from '../../lib/toast';
import type { BndEntitlement, BndPage, BndSection, BndTenant } from '../../types';

type TypeOption = {
    value: string;
    label: string;
};

type Props = {
    tenant: BndTenant;
    pages: BndPage[];
    sections: BndSection[];
    page_types: TypeOption[];
    section_types: TypeOption[];
    entitlement: BndEntitlement;
};

function quotaOf(entitlement: BndEntitlement, key: string) {
    return entitlement.quotas.find((quota) => quota.key === key);
}

function QuotaNote({ entitlement, quotaKey }: { entitlement: BndEntitlement; quotaKey: string }) {
    const quota = quotaOf(entitlement, quotaKey);
    if (!quota) {
        return null;
    }
    return (
        <QuotaMeter
            quota={quota}
            note={quotaKey === 'pages' ? 'Hanya halaman aktif yang dihitung.' : undefined}
        />
    );
}

function move(url: string, direction: 'up' | 'down') {
    router.post(url, { direction }, { preserveScroll: true });
}

function PageEditor({ page, entitlement }: { page: BndPage; entitlement: BndEntitlement }) {
    const canEdit = entitlement.can_edit;
    const hasPerPageSeo = entitlement.features.includes('per_page_seo');
    const hasCustomOg = entitlement.features.includes('open_graph');
    const isHome = page.type === 'home';
    const confirm = useConfirm();
    const toast = useAppToast();

    const form = useForm({
        type: page.type,
        title: page.title,
        slug: page.slug,
        is_active: page.is_active,
        is_indexable: page.is_indexable,
        meta_title: page.meta_title ?? '',
        meta_description: page.meta_description ?? '',
        og_title: page.og_title ?? '',
        og_description: page.og_description ?? '',
        body: page.body ?? '',
    });

    function savePage() {
        if (!canEdit) {
            toast.warning('Langganan tidak aktif', 'Perpanjang langganan untuk mengedit konten.');
            return;
        }
        form.post(`/app/konten/halaman/${page.id}`, { preserveScroll: true });
    }

    async function destroyPage() {
        const ok = await confirm({
            title: 'Hapus Halaman?',
            description: `Halaman "${page.title}" beserta seluruh section-nya akan dihapus dari website Anda. Tindakan ini tidak dapat dibatalkan.`,
            actionLabel: 'Hapus Halaman',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/app/konten/halaman/${page.id}`, { preserveScroll: true });
    }

    return (
        <Card padding={5}>
            <VStack gap={4}>
                <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
                    <VStack gap={0}>
                        <Heading level={3}>Edit Halaman: {page.title}</Heading>
                        <Text type="supporting" color="secondary">
                            {page.type_label} · {page.path}
                        </Text>
                    </VStack>
                    <HStack gap={2} wrap="wrap">
                        <Badge
                            label={page.is_active ? 'Aktif' : 'Nonaktif'}
                            variant={page.is_active ? 'success' : 'neutral'}
                        />
                        <Badge
                            label={page.is_indexable ? 'Dapat Diindeks' : 'Tidak Diindeks'}
                            variant={page.is_indexable ? 'info' : 'neutral'}
                        />
                    </HStack>
                </HStack>

                <Grid columns={{ minWidth: 240, max: 2 }} gap={5}>
                    <TextInput
                        label="Judul Halaman"
                        value={form.data.title}
                        onChange={(value) => form.setData('title', value)}
                        isRequired
                        isDisabled={!canEdit}
                        status={form.errors.title ? { type: 'error', message: form.errors.title } : undefined}
                    />
                    <TextInput
                        label="Slug (Alamat Halaman)"
                        value={form.data.slug}
                        onChange={(value) => form.setData('slug', value)}
                        placeholder="tentang-kami"
                        description={
                            isHome
                                ? 'Halaman Beranda memakai alamat utama website dan slug-nya tidak dapat diubah.'
                                : 'Mengubah slug membuat pengalihan otomatis dari alamat lama.'
                        }
                        isOptional
                        isDisabled={!canEdit || isHome}
                        status={form.errors.slug ? { type: 'error', message: form.errors.slug } : undefined}
                    />
                </Grid>

                <Grid columns={{ minWidth: 240, max: 2 }} gap={5}>
                    <Switch
                        label="Halaman Aktif"
                        value={form.data.is_active}
                        onChange={(checked) => form.setData('is_active', checked)}
                        isDisabled={!canEdit}
                    />
                    <Switch
                        label="Dapat Diindeks Mesin Pencari"
                        value={form.data.is_indexable}
                        onChange={(checked) => form.setData('is_indexable', checked)}
                        isDisabled={!canEdit}
                    />
                </Grid>

                <TextArea
                    label="Isi Halaman"
                    value={form.data.body}
                    onChange={(value) => form.setData('body', value)}
                    placeholder="Tulis isi halaman di sini. Pisahkan paragraf dengan baris kosong."
                    rows={6}
                    isOptional
                    isDisabled={!canEdit}
                    status={form.errors.body ? { type: 'error', message: form.errors.body } : undefined}
                />

                <VStack gap={3}>
                    <HStack gap={2} vAlign="center" wrap="wrap">
                        <Text type="body" weight="semibold">
                            SEO Per Halaman
                        </Text>
                        {!hasPerPageSeo && <Badge label="Butuh Business/Add-on" variant="warning" />}
                    </HStack>
                    <Grid columns={{ minWidth: 240, max: 2 }} gap={5}>
                        <TextInput
                            label="Meta Title"
                            value={form.data.meta_title}
                            onChange={(value) => form.setData('meta_title', value)}
                            placeholder="Judul untuk hasil pencarian Google"
                            isOptional
                            isDisabled={!canEdit || !hasPerPageSeo}
                            status={
                                form.errors.meta_title ? { type: 'error', message: form.errors.meta_title } : undefined
                            }
                        />
                        <TextInput
                            label="OG Title Kustom (Berbagi Sosial)"
                            value={form.data.og_title}
                            onChange={(value) => form.setData('og_title', value)}
                            placeholder="Judul saat dibagikan ke media sosial"
                            description={
                                hasCustomOg
                                    ? undefined
                                    : 'Membutuhkan fitur Open Graph Kustom. Pratinjau dasar memakai judul halaman.'
                            }
                            isOptional
                            isDisabled={!canEdit || !hasCustomOg}
                            status={form.errors.og_title ? { type: 'error', message: form.errors.og_title } : undefined}
                        />
                    </Grid>
                    <TextArea
                        label="Meta Description"
                        value={form.data.meta_description}
                        onChange={(value) => form.setData('meta_description', value)}
                        placeholder="Ringkasan halaman untuk hasil pencarian (maks. 160 karakter ideal)."
                        rows={3}
                        isOptional
                        isDisabled={!canEdit || !hasPerPageSeo}
                        status={
                            form.errors.meta_description
                                ? { type: 'error', message: form.errors.meta_description }
                                : undefined
                        }
                    />
                    <TextArea
                        label="OG Description Kustom (Berbagi Sosial)"
                        value={form.data.og_description}
                        onChange={(value) => form.setData('og_description', value)}
                        placeholder="Ringkasan saat dibagikan ke media sosial."
                        description={
                            hasCustomOg
                                ? undefined
                                : 'Membutuhkan fitur Open Graph Kustom. Pratinjau dasar memakai ringkasan halaman.'
                        }
                        rows={3}
                        isOptional
                        isDisabled={!canEdit || !hasCustomOg}
                        status={
                            form.errors.og_description
                                ? { type: 'error', message: form.errors.og_description }
                                : undefined
                        }
                    />
                    {!hasPerPageSeo && (
                        <Text type="supporting" color="secondary">
                            Meta title dan meta description per halaman membutuhkan paket Business/Professional atau
                            add-on Per-Page SEO. SEO global tetap dapat diatur di menu SEO.
                        </Text>
                    )}
                </VStack>

                <HStack gap={2} wrap="wrap">
                    <Button label="Simpan Halaman" variant="primary" isLoading={form.processing} onClick={savePage} />
                    {!isHome && (
                        <Button
                            label="Hapus Halaman"
                            variant="destructive"
                            isDisabled={!canEdit}
                            onClick={() => void destroyPage()}
                        />
                    )}
                </HStack>
                {isHome && (
                    <Text type="supporting" color="secondary">
                        Halaman Beranda tidak dapat dihapus.
                    </Text>
                )}
            </VStack>
        </Card>
    );
}

function SectionManager({
    page,
    sections,
    sectionTypes,
    entitlement,
}: {
    page: BndPage;
    sections: BndSection[];
    sectionTypes: TypeOption[];
    entitlement: BndEntitlement;
}) {
    const canEdit = entitlement.can_edit;
    const sectionsQuota = quotaOf(entitlement, 'sections');
    const sectionsFull = sectionsQuota ? sectionsQuota.used >= sectionsQuota.limit : false;
    const [editing, setEditing] = useState<BndSection | null>(null);
    const confirm = useConfirm();
    const toast = useAppToast();

    const form = useForm({
        type: sectionTypes[0]?.value ?? 'text',
        title: '',
        subtitle: '',
        body: '',
        is_active: true,
        image: null as File | null,
    });

    function resetForm() {
        setEditing(null);
        form.reset();
        form.clearErrors();
    }

    function startEdit(section: BndSection) {
        setEditing(section);
        form.setData({
            type: section.type,
            title: section.title ?? '',
            subtitle: section.subtitle ?? '',
            body: section.body ?? '',
            is_active: section.is_active,
            image: null,
        });
        form.clearErrors();
    }

    function submit() {
        if (!canEdit) {
            toast.warning('Langganan tidak aktif', 'Perpanjang langganan untuk mengedit konten.');
            return;
        }
        if (!editing && sectionsFull) {
            toast.warning(
                'Kuota tercapai',
                `Kuota ${sectionsQuota?.label.toLowerCase() ?? 'section'} paket Anda sudah penuh. Tambah add-on atau naik paket untuk menambah.`,
            );
            return;
        }
        const url = editing ? `/app/konten/section/${editing.id}` : `/app/konten/halaman/${page.id}/section`;
        form.post(url, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => resetForm(),
        });
    }

    async function destroySection(section: BndSection) {
        const ok = await confirm({
            title: 'Hapus Section?',
            description: `Section "${section.title ?? section.type_label}" akan dihapus dari halaman "${page.title}". Tindakan ini tidak dapat dibatalkan.`,
            actionLabel: 'Hapus Section',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/app/konten/section/${section.id}`, { preserveScroll: true });
    }

    return (
        <Card padding={5}>
            <VStack gap={4}>
                <VStack gap={1}>
                    <Heading level={3}>Section — {page.title}</Heading>
                    <Text type="body" color="secondary">
                        Section adalah blok isi yang tampil berurutan di halaman ini.
                    </Text>
                    <QuotaNote entitlement={entitlement} quotaKey="sections" />
                </VStack>

                <Card padding={0} variant="muted">
                    <VStack gap={0} className="overflow-x-auto">
                        <Table
                            data={sections}
                            idKey="id"
                            hasHover
                            emptyState={
                                <EmptyState
                                    title="Belum ada section"
                                    description="Tambahkan section pertama untuk halaman ini di bawah."
                                />
                            }
                            columns={[
                                {
                                    key: 'section',
                                    header: 'SECTION',
                                    width: proportional(1, { minWidth: 128 }),
                                    renderCell: (row: BndSection) => (
                                        <HStack gap={3} vAlign="center">
                                            {row.image_url && (
                                                <img
                                                    src={row.image_url}
                                                    alt={row.title ?? row.type_label}
                                                    className="h-12 w-16 shrink-0 rounded-lg border border-line object-cover"
                                                />
                                            )}
                                            <VStack gap={0}>
                                                <Text type="body" weight="semibold">
                                                    {row.title ?? row.type_label}
                                                </Text>
                                                {row.subtitle && (
                                                    <Text type="supporting" color="secondary" maxLines={1}>
                                                        {row.subtitle}
                                                    </Text>
                                                )}
                                            </VStack>
                                        </HStack>
                                    ),
                                },
                                {
                                    key: 'type',
                                    header: 'TIPE',
                                    width: pixel(150),
                                    renderCell: (row: BndSection) => <Badge label={row.type_label} variant="info" />,
                                },
                                {
                                    key: 'status',
                                    header: 'STATUS',
                                    width: pixel(210),
                                    renderCell: (row: BndSection) => (
                                        <Badge
                                            label={row.is_active ? 'Aktif' : 'Nonaktif'}
                                            variant={row.is_active ? 'success' : 'neutral'}
                                        />
                                    ),
                                },
                                {
                                    key: 'aksi',
                                    header: 'AKSI',
                                    width: pixel(320),
                                    renderCell: (row: BndSection) => {
                                        const index = sections.findIndex((section) => section.id === row.id);
                                        return (
                                            <HStack gap={2} wrap="wrap">
                                                <Button
                                                    label="Edit"
                                                    size="sm"
                                                    variant="secondary"
                                                    isDisabled={!canEdit}
                                                    onClick={() => startEdit(row)}
                                                />
                                                <Button
                                                    label="Naik"
                                                    size="sm"
                                                    variant="ghost"
                                                    isDisabled={!canEdit || index <= 0}
                                                    onClick={() => move(`/app/konten/section/${row.id}/move`, 'up')}
                                                />
                                                <Button
                                                    label="Turun"
                                                    size="sm"
                                                    variant="ghost"
                                                    isDisabled={!canEdit || index >= sections.length - 1}
                                                    onClick={() => move(`/app/konten/section/${row.id}/move`, 'down')}
                                                />
                                                <Button
                                                    label="Hapus"
                                                    size="sm"
                                                    variant="destructive"
                                                    isDisabled={!canEdit}
                                                    onClick={() => void destroySection(row)}
                                                />
                                            </HStack>
                                        );
                                    },
                                },
                            ]}
                        />
                    </VStack>
                </Card>

                <VStack gap={3}>
                    <Heading level={4}>
                        {editing ? `Edit Section: ${editing.title ?? editing.type_label}` : 'Tambah Section'}
                    </Heading>
                    <Grid columns={{ minWidth: 240, max: 2 }} gap={5}>
                        <Selector
                            label="Tipe Section"
                            value={form.data.type}
                            options={sectionTypes}
                            onChange={(value) => form.setData('type', value ?? 'text')}
                            isDisabled={!canEdit}
                            status={form.errors.type ? { type: 'error', message: form.errors.type } : undefined}
                        />
                        <TextInput
                            label="Judul Section"
                            value={form.data.title}
                            onChange={(value) => form.setData('title', value)}
                            placeholder="Judul blok ini"
                            isOptional
                            isDisabled={!canEdit}
                            status={form.errors.title ? { type: 'error', message: form.errors.title } : undefined}
                        />
                    </Grid>
                    <TextInput
                        label="Subjudul Section"
                        value={form.data.subtitle}
                        onChange={(value) => form.setData('subtitle', value)}
                        placeholder="Penjelasan singkat di bawah judul"
                        isOptional
                        isDisabled={!canEdit}
                        status={form.errors.subtitle ? { type: 'error', message: form.errors.subtitle } : undefined}
                    />
                    <TextArea
                        label="Isi Section"
                        value={form.data.body}
                        onChange={(value) => form.setData('body', value)}
                        placeholder="Tulis isi section di sini."
                        rows={4}
                        isOptional
                        isDisabled={!canEdit}
                        status={form.errors.body ? { type: 'error', message: form.errors.body } : undefined}
                    />
                    {editing?.image_url && (
                        <img
                            src={editing.image_url}
                            alt={editing.title ?? editing.type_label}
                            className="h-24 w-40 rounded-xl border border-line object-cover"
                        />
                    )}
                    <Grid columns={{ minWidth: 240, max: 2 }} gap={5} align="start">
                        <FileInput
                            label="Gambar Section"
                            value={form.data.image}
                            onChange={(files) => form.setData('image', files instanceof File ? files : null)}
                            accept="image/*"
                            isOptional
                            isDisabled={!canEdit}
                            status={form.errors.image ? { type: 'error', message: form.errors.image } : undefined}
                        />
                        <Switch
                            label="Section Aktif"
                            value={form.data.is_active}
                            onChange={(checked) => form.setData('is_active', checked)}
                            isDisabled={!canEdit}
                        />
                    </Grid>
                    <HStack gap={2} wrap="wrap">
                        <Button
                            label={editing ? 'Simpan Section' : 'Tambah Section'}
                            variant="primary"
                            isLoading={form.processing}
                            onClick={submit}
                        />
                        {editing && <Button label="Batal Edit" variant="secondary" onClick={resetForm} />}
                    </HStack>
                    {!editing && sectionsFull && (
                        <Text type="supporting" color="secondary">
                            Kuota section penuh. Tambah add-on kuota section di menu Langganan &amp; Tagihan.
                        </Text>
                    )}
                </VStack>
            </VStack>
        </Card>
    );
}

export default function Pages({ tenant, pages, sections, page_types, section_types, entitlement }: Props) {
    const canEdit = entitlement.can_edit;
    const pagesQuota = quotaOf(entitlement, 'pages');
    const pagesFull = pagesQuota ? pagesQuota.used >= pagesQuota.limit : false;
    const [selectedPageId, setSelectedPageId] = useState<number | null>(pages[0]?.id ?? null);
    const confirm = useConfirm();
    const toast = useAppToast();

    const selectedPage = pages.find((page) => page.id === selectedPageId) ?? pages[0] ?? null;
    const selectedSections = selectedPage ? sections.filter((section) => section.page_id === selectedPage.id) : [];

    const createForm = useForm({
        type: 'custom',
        title: '',
        slug: '',
        is_active: true,
        is_indexable: true,
        meta_title: '',
        meta_description: '',
        og_title: '',
        og_description: '',
        body: '',
    });

    function createPage() {
        if (!canEdit) {
            toast.warning('Langganan tidak aktif', 'Perpanjang langganan untuk mengedit konten.');
            return;
        }
        // Kuota hanya membatasi halaman aktif: saat penuh, halaman baru
        // tetap bisa disiapkan sebagai draf nonaktif.
        createForm.transform((data) => ({ ...data, is_active: pagesFull ? false : data.is_active }));
        createForm.post('/app/konten/halaman', {
            preserveScroll: true,
            onSuccess: () => createForm.reset(),
        });
    }

    async function destroyPage(page: BndPage) {
        const ok = await confirm({
            title: 'Hapus Halaman?',
            description: `Halaman "${page.title}" beserta seluruh section-nya akan dihapus dari website Anda. Tindakan ini tidak dapat dibatalkan.`,
            actionLabel: 'Hapus Halaman',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/app/konten/halaman/${page.id}`, { preserveScroll: true });
    }

    return (
        <AppLayout title="Halaman & Section">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <Heading level={1}>Halaman &amp; Section</Heading>
                    <Text type="body" color="secondary">
                        Susun halaman website {tenant.company_name} dan blok isi (section) di setiap halaman.
                    </Text>
                </VStack>
                <Button label="Pratinjau Website" variant="secondary" href="/app/pratinjau" as={Link} />
            </HStack>

            {!canEdit && (
                <Banner
                    status="warning"
                    title="Langganan tidak aktif"
                    description="Halaman dan section hanya dapat diubah saat langganan aktif."
                    endContent={<Button label="Perpanjang Langganan" size="sm" href="/app/langganan" as={Link} />}
                />
            )}

            <Card padding={5}>
                <VStack gap={4}>
                    <VStack gap={1}>
                        <Heading level={3}>Tambah Halaman</Heading>
                        <QuotaNote entitlement={entitlement} quotaKey="pages" />
                    </VStack>
                    <Grid columns={{ minWidth: 220, max: 3 }} gap={5}>
                        <Selector
                            label="Tipe Halaman"
                            value={createForm.data.type}
                            options={page_types}
                            onChange={(value) => createForm.setData('type', value ?? 'custom')}
                            isDisabled={!canEdit}
                            status={
                                createForm.errors.type ? { type: 'error', message: createForm.errors.type } : undefined
                            }
                        />
                        <TextInput
                            label="Judul Halaman"
                            value={createForm.data.title}
                            onChange={(value) => createForm.setData('title', value)}
                            placeholder="Tentang Kami"
                            isRequired
                            isDisabled={!canEdit}
                            status={
                                createForm.errors.title
                                    ? { type: 'error', message: createForm.errors.title }
                                    : undefined
                            }
                        />
                        <TextInput
                            label="Slug"
                            value={createForm.data.slug}
                            onChange={(value) => createForm.setData('slug', value)}
                            placeholder="tentang-kami"
                            description="Kosongkan untuk dibuat otomatis dari judul."
                            isOptional
                            isDisabled={!canEdit}
                            status={
                                createForm.errors.slug ? { type: 'error', message: createForm.errors.slug } : undefined
                            }
                        />
                    </Grid>
                    <HStack gap={2} wrap="wrap" vAlign="center">
                        <Button
                            label={pagesFull ? 'Tambah sebagai Draf Nonaktif' : 'Tambah Halaman'}
                            variant="primary"
                            isLoading={createForm.processing}
                            isDisabled={!canEdit}
                            onClick={createPage}
                        />
                        {pagesFull && (
                            <Text type="supporting" color="secondary">
                                Kuota halaman aktif penuh. Halaman baru disimpan sebagai draf nonaktif; aktifkan
                                setelah kuota tersedia, halaman lain dinonaktifkan, atau add-on ditambah di menu
                                Langganan &amp; Tagihan.
                            </Text>
                        )}
                    </HStack>
                </VStack>
            </Card>

            <Card padding={0}>
                <VStack gap={0}>
                    <VStack gap={1} padding={6}>
                        <Heading level={3}>Daftar Halaman</Heading>
                        <Text type="body" color="secondary">
                            Pilih “Kelola” untuk mengedit halaman dan section-nya di bawah tabel ini.
                        </Text>
                    </VStack>
                    <VStack gap={0} className="overflow-x-auto">
                        <Table
                            data={pages}
                            idKey="id"
                            hasHover
                            emptyState={
                                <EmptyState
                                    title="Belum ada halaman"
                                    description="Tambahkan halaman pertama Anda di atas."
                                />
                            }
                            columns={[
                                {
                                    key: 'page',
                                    header: 'HALAMAN',
                                    width: proportional(1.4, { minWidth: 240 }),
                                    renderCell: (row: BndPage) => (
                                        <VStack gap={0}>
                                            <HStack gap={2} vAlign="center" wrap="wrap">
                                                <Text type="body" weight="semibold">
                                                    {row.title}
                                                </Text>
                                                {selectedPage?.id === row.id && (
                                                    <Badge label="Dipilih" variant="info" />
                                                )}
                                            </HStack>
                                            <Text type="supporting" color="secondary">
                                                {row.path}
                                            </Text>
                                        </VStack>
                                    ),
                                },
                                {
                                    key: 'type',
                                    header: 'TIPE',
                                    width: pixel(150),
                                    renderCell: (row: BndPage) => <Badge label={row.type_label} variant="info" />,
                                },
                                {
                                    key: 'status',
                                    header: 'STATUS',
                                    width: pixel(210),
                                    renderCell: (row: BndPage) => (
                                        <HStack gap={2} wrap="wrap">
                                            <Badge
                                                label={row.is_active ? 'Aktif' : 'Nonaktif'}
                                                variant={row.is_active ? 'success' : 'neutral'}
                                            />
                                            <Badge
                                                label={row.is_indexable ? 'Diindeks' : 'Tidak Diindeks'}
                                                variant={row.is_indexable ? 'info' : 'neutral'}
                                            />
                                        </HStack>
                                    ),
                                },
                                {
                                    key: 'sections',
                                    header: 'SECTION',
                                    width: pixel(130),
                                    renderCell: (row: BndPage) => String(row.section_count),
                                },
                                {
                                    key: 'aksi',
                                    header: 'AKSI',
                                    width: pixel(320),
                                    renderCell: (row: BndPage) => {
                                        const index = pages.findIndex((page) => page.id === row.id);
                                        return (
                                            <HStack gap={2} wrap="wrap">
                                                <Button
                                                    label="Kelola"
                                                    size="sm"
                                                    variant="secondary"
                                                    onClick={() => setSelectedPageId(row.id)}
                                                />
                                                <Button
                                                    label="Naik"
                                                    size="sm"
                                                    variant="ghost"
                                                    isDisabled={!canEdit || index <= 0}
                                                    onClick={() => move(`/app/konten/halaman/${row.id}/move`, 'up')}
                                                />
                                                <Button
                                                    label="Turun"
                                                    size="sm"
                                                    variant="ghost"
                                                    isDisabled={!canEdit || index >= pages.length - 1}
                                                    onClick={() => move(`/app/konten/halaman/${row.id}/move`, 'down')}
                                                />
                                                {row.type !== 'home' && (
                                                    <Button
                                                        label="Hapus"
                                                        size="sm"
                                                        variant="destructive"
                                                        isDisabled={!canEdit}
                                                        onClick={() => void destroyPage(row)}
                                                    />
                                                )}
                                            </HStack>
                                        );
                                    },
                                },
                            ]}
                        />
                    </VStack>
                </VStack>
            </Card>

            {selectedPage ? (
                <VStack gap={4}>
                    <PageEditor key={selectedPage.id} page={selectedPage} entitlement={entitlement} />
                    <SectionManager
                        key={`sections-${selectedPage.id}`}
                        page={selectedPage}
                        sections={selectedSections}
                        sectionTypes={section_types}
                        entitlement={entitlement}
                    />
                </VStack>
            ) : (
                <EmptyState
                    title="Belum ada halaman"
                    description="Tambahkan halaman pertama Anda untuk mulai mengelola section."
                />
            )}
        </AppLayout>
    );
}
