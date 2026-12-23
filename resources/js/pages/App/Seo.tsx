import { Link, useForm } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Table, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppLayout from '../../layouts/AppLayout';
import { useAppToast } from '../../lib/toast';
import type { BndEntitlement, BndPage, BndTenant, BndWebsite } from '../../types';

type Props = {
    tenant: BndTenant;
    website: BndWebsite;
    pages: BndPage[];
    entitlement: BndEntitlement;
    sitemap_url: string;
    robots_url: string;
};

function FeatureRow({ label, description, active }: { label: string; description: string; active: boolean }) {
    return (
        <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
            <VStack gap={0}>
                <Text type="body" weight="semibold">
                    {label}
                </Text>
                <Text type="supporting" color="secondary">
                    {description}
                </Text>
            </VStack>
            <Badge label={active ? 'Aktif' : 'Butuh Business/Add-on'} variant={active ? 'success' : 'warning'} />
        </HStack>
    );
}

export default function Seo({ tenant, website, pages, entitlement, sitemap_url, robots_url }: Props) {
    const canEdit = entitlement.can_edit;
    const hasCustomOg = entitlement.features.includes('open_graph');
    const canonical =
        tenant.custom_domain && tenant.domain_verified ? `https://${tenant.custom_domain}` : tenant.site_path;

    const form = useForm({
        meta_title: website.meta_title ?? '',
        meta_description: website.meta_description ?? '',
        og_image: null as File | null,
    });

    const toast = useAppToast();

    function submit() {
        if (!canEdit) {
            toast.warning('Langganan tidak aktif', 'Perpanjang langganan untuk mengedit konten.');
            return;
        }
        form.post('/app/seo', { forceFormData: true, preserveScroll: true });
    }

    return (
        <AppLayout title="SEO">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <Heading level={1}>SEO</Heading>
                    <Text type="body" color="secondary">
                        Bantu mesin pencari seperti Google memahami dan menampilkan website {tenant.company_name}.
                    </Text>
                </VStack>
                <Button label="Pratinjau Website" variant="secondary" href="/app/pratinjau" as={Link} />
            </HStack>

            {!canEdit && (
                <Banner
                    status="warning"
                    title="Langganan tidak aktif"
                    description="Pengaturan SEO hanya dapat diubah saat langganan aktif."
                    endContent={<Button label="Perpanjang Langganan" size="sm" href="/app/langganan" as={Link} />}
                />
            )}

            <Grid columns={{ minWidth: 300, max: 2 }} gap={5} align="start">
                <Card padding={5}>
                    <VStack gap={3}>
                        <Heading level={3}>Alamat Resmi (Canonical)</Heading>
                        <Text type="body" weight="semibold">
                            {canonical}
                        </Text>
                        <Text type="body" color="secondary">
                            {tenant.custom_domain && tenant.domain_verified
                                ? 'Website memakai domain kustom terverifikasi sebagai alamat resmi di mesin pencari.'
                                : 'Website memakai alamat platform. Aktifkan dan verifikasi domain kustom agar alamat resmi memakai domain Anda.'}
                        </Text>
                        <HStack gap={2} wrap="wrap">
                            <Button label="Atur Domain" size="sm" variant="secondary" href="/app/domain" as={Link} />
                            <Button
                                label="Lihat Sitemap"
                                size="sm"
                                variant="ghost"
                                href={sitemap_url}
                                target="_blank"
                                rel="noopener noreferrer"
                            />
                            <Button
                                label="Lihat Robots.txt"
                                size="sm"
                                variant="ghost"
                                href={robots_url}
                                target="_blank"
                                rel="noopener noreferrer"
                            />
                        </HStack>
                    </VStack>
                </Card>

                <Card padding={5}>
                    <VStack gap={3}>
                        <Heading level={3}>Fitur SEO Paket Anda</Heading>
                        <Text type="body" color="secondary">
                            SEO Basic (meta global, struktur halaman, dan alamat ramah mesin pencari) termasuk di semua
                            paket. Fitur lanjutan mengikuti paket atau add-on Anda.
                        </Text>
                        <FeatureRow
                            label="SEO Per Halaman"
                            description="Meta title & description khusus untuk setiap halaman."
                            active={entitlement.features.includes('per_page_seo')}
                        />
                        <FeatureRow
                            label="Open Graph Kustom"
                            description="Judul, ringkasan, dan gambar kustom saat tautan dibagikan. Pratinjau dasar otomatis aktif untuk semua paket."
                            active={entitlement.features.includes('open_graph')}
                        />
                        <FeatureRow
                            label="Sitemap XML"
                            description="Peta situs otomatis untuk membantu Google menemukan halaman Anda."
                            active={entitlement.features.includes('sitemap')}
                        />
                    </VStack>
                </Card>
            </Grid>

            <Card padding={5}>
                <VStack gap={4}>
                    <VStack gap={1}>
                        <Heading level={3}>SEO Global Website</Heading>
                        <Text type="body" color="secondary">
                            Berlaku sebagai bawaan untuk halaman yang belum memiliki meta khusus.
                        </Text>
                    </VStack>
                    <TextInput
                        label="Meta Title Global"
                        value={form.data.meta_title}
                        onChange={(value) => form.setData('meta_title', value)}
                        placeholder={`${tenant.company_name} — Company Profile`}
                        description={`Judul di hasil pencarian Google. Ideal maksimal 60 karakter. Saat ini ${form.data.meta_title.length} karakter.`}
                        isOptional
                        isDisabled={!canEdit}
                        status={form.errors.meta_title ? { type: 'error', message: form.errors.meta_title } : undefined}
                    />
                    <TextArea
                        label="Meta Description Global"
                        value={form.data.meta_description}
                        onChange={(value) => form.setData('meta_description', value)}
                        placeholder="Ringkasan perusahaan Anda untuk hasil pencarian Google."
                        description={`Ideal maksimal 160 karakter. Saat ini ${form.data.meta_description.length} karakter.`}
                        rows={3}
                        isOptional
                        isDisabled={!canEdit}
                        status={
                            form.errors.meta_description
                                ? { type: 'error', message: form.errors.meta_description }
                                : undefined
                        }
                    />
                    {website.og_image_url && (
                        <img
                            src={website.og_image_url}
                            alt="Gambar Open Graph saat ini"
                            className="h-28 w-48 rounded-xl border border-line object-cover"
                        />
                    )}
                    <FileInput
                        label="Gambar Open Graph Kustom (OG Image)"
                        value={form.data.og_image}
                        onChange={(files) => form.setData('og_image', files instanceof File ? files : null)}
                        accept="image/*"
                        description={
                            hasCustomOg
                                ? 'Gambar yang tampil saat tautan website dibagikan ke WhatsApp dan media sosial.'
                                : 'Membutuhkan fitur Open Graph Kustom. Tanpa fitur ini, pratinjau memakai gambar hero atau logo Anda.'
                        }
                        isOptional
                        isDisabled={!canEdit || !hasCustomOg}
                        status={form.errors.og_image ? { type: 'error', message: form.errors.og_image } : undefined}
                    />
                    <HStack gap={2} wrap="wrap">
                        <Button
                            label="Simpan Pengaturan SEO"
                            variant="primary"
                            isLoading={form.processing}
                            onClick={submit}
                        />
                    </HStack>
                </VStack>
            </Card>

            <Card padding={0}>
                <VStack gap={0}>
                    <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap" padding={6}>
                        <VStack gap={0}>
                            <Heading level={3}>SEO Per Halaman</Heading>
                            <Text type="body" color="secondary">
                                Ringkasan meta setiap halaman. Ubah melalui menu Halaman &amp; Section.
                            </Text>
                        </VStack>
                        <Button
                            label="Kelola Halaman"
                            size="sm"
                            variant="secondary"
                            href="/app/konten/halaman"
                            as={Link}
                        />
                    </HStack>
                    <VStack gap={0} className="overflow-x-auto">
                        <Table
                            data={pages}
                            idKey="id"
                            hasHover
                            emptyState={
                                <EmptyState
                                    title="Belum ada halaman"
                                    description="Halaman website akan muncul di sini."
                                />
                            }
                            columns={[
                                {
                                    key: 'page',
                                    header: 'HALAMAN',
                                    width: proportional(1, { minWidth: 200 }),
                                    renderCell: (row: BndPage) => (
                                        <VStack gap={0}>
                                            <Text type="body" weight="semibold">
                                                {row.title}
                                            </Text>
                                            <Text type="supporting" color="secondary">
                                                {row.path}
                                            </Text>
                                        </VStack>
                                    ),
                                },
                                {
                                    key: 'indexable',
                                    header: 'INDEKS',
                                    width: proportional(1, { minWidth: 116 }),
                                    renderCell: (row: BndPage) => (
                                        <Badge
                                            label={row.is_indexable ? 'Dapat Diindeks' : 'Tidak Diindeks'}
                                            variant={row.is_indexable ? 'info' : 'neutral'}
                                        />
                                    ),
                                },
                                {
                                    key: 'meta_title',
                                    header: 'META TITLE',
                                    width: proportional(1, { minWidth: 220 }),
                                    renderCell: (row: BndPage) => row.meta_title ?? '—',
                                },
                                {
                                    key: 'meta_description',
                                    header: 'META DESCRIPTION',
                                    width: proportional(1, { minWidth: 260 }),
                                    renderCell: (row: BndPage) => (
                                        <Text type="body" maxLines={2}>
                                            {row.meta_description ?? '—'}
                                        </Text>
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
