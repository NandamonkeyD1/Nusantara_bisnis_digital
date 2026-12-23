import { Link, useForm } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppLayout from '../../layouts/AppLayout';
import { useAppToast } from '../../lib/toast';
import type { BndEntitlement, BndTenant, BndWebsite } from '../../types';

type Props = {
    tenant: BndTenant;
    website: BndWebsite;
    entitlement: BndEntitlement;
};

export default function Profile({ tenant, website, entitlement }: Props) {
    const canEdit = entitlement.can_edit;
    const form = useForm({
        company_name: tenant.company_name,
        tagline: tenant.tagline ?? '',
        description: tenant.description ?? '',
        founded_year: tenant.founded_year,
        business_category: tenant.business_category ?? '',
        address: tenant.address ?? '',
        city: tenant.city ?? '',
        province: tenant.province ?? '',
        postal_code: tenant.postal_code ?? '',
        country: tenant.country ?? '',
        phone: tenant.phone ?? '',
        email: tenant.email ?? '',
        whatsapp: tenant.whatsapp ?? '',
        operating_hours: tenant.operating_hours ?? '',
        maps_url: tenant.maps_url ?? '',
        logo: null as File | null,
        photo: null as File | null,
    });

    const toast = useAppToast();

    function submit() {
        if (!canEdit) {
            toast.warning('Langganan tidak aktif', 'Perpanjang langganan untuk mengedit konten.');
            return;
        }
        form.post('/app/profil', { forceFormData: true, preserveScroll: true });
    }

    return (
        <AppLayout title="Profil Perusahaan">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <Heading level={1}>Profil Perusahaan</Heading>
                    <Text type="body" color="secondary">
                        Informasi ini ditampilkan di website company profile Anda.
                    </Text>
                </VStack>
                <HStack gap={2} vAlign="center" wrap="wrap">
                    <Badge
                        label={website.is_published ? 'Website Terpublikasi' : 'Website Draft'}
                        variant={website.is_published ? 'success' : 'neutral'}
                    />
                    <Button label="Pratinjau Website" variant="secondary" href="/app/pratinjau" as={Link} />
                </HStack>
            </HStack>

            {!canEdit && (
                <Banner
                    status="warning"
                    title="Langganan tidak aktif"
                    description="Profil hanya dapat diubah saat langganan aktif. Perpanjang langganan untuk kembali mengedit."
                    endContent={<Button label="Perpanjang Langganan" size="sm" href="/app/langganan" as={Link} />}
                />
            )}

            <Card padding={5}>
                <VStack gap={3}>
                    <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
                        <Heading level={3}>Alamat Website</Heading>
                        <Button label="Atur Domain" size="sm" variant="secondary" href="/app/domain" as={Link} />
                    </HStack>
                    <Text type="body" color="secondary">
                        {tenant.custom_domain && tenant.domain_verified
                            ? `https://${tenant.custom_domain}`
                            : tenant.site_path}
                    </Text>
                </VStack>
            </Card>

            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    submit();
                }}
            >
                <VStack gap={4}>
                    <Card padding={5}>
                        <VStack gap={4}>
                            <Heading level={3}>Identitas Perusahaan</Heading>
                            <TextInput
                                label="Nama Perusahaan"
                                value={form.data.company_name}
                                onChange={(value) => form.setData('company_name', value)}
                                placeholder="PT Contoh Sejahtera"
                                isRequired
                                isDisabled={!canEdit}
                                status={
                                    form.errors.company_name
                                        ? { type: 'error', message: form.errors.company_name }
                                        : undefined
                                }
                            />
                            <TextInput
                                label="Tagline"
                                value={form.data.tagline}
                                onChange={(value) => form.setData('tagline', value)}
                                placeholder="Solusi terpercaya untuk bisnis Anda"
                                isOptional
                                isDisabled={!canEdit}
                                status={
                                    form.errors.tagline ? { type: 'error', message: form.errors.tagline } : undefined
                                }
                            />
                            <TextArea
                                label="Deskripsi Perusahaan"
                                value={form.data.description}
                                onChange={(value) => form.setData('description', value)}
                                placeholder="Ceritakan perusahaan Anda: bidang usaha, keunggulan, dan pengalaman."
                                rows={5}
                                isOptional
                                isDisabled={!canEdit}
                                status={
                                    form.errors.description
                                        ? { type: 'error', message: form.errors.description }
                                        : undefined
                                }
                            />
                            <Grid columns={{ minWidth: 240, max: 2 }} gap={5}>
                                <NumberInput
                                    label="Tahun Berdiri"
                                    value={form.data.founded_year}
                                    onChange={(value) => form.setData('founded_year', value)}
                                    placeholder="2015"
                                    min={1800}
                                    max={2100}
                                    isIntegerOnly
                                    isOptional
                                    isDisabled={!canEdit}
                                    status={
                                        form.errors.founded_year
                                            ? { type: 'error', message: form.errors.founded_year }
                                            : undefined
                                    }
                                />
                                <TextInput
                                    label="Kategori Bisnis"
                                    value={form.data.business_category}
                                    onChange={(value) => form.setData('business_category', value)}
                                    placeholder="Konstruksi, Kuliner, Jasa, ..."
                                    isOptional
                                    isDisabled={!canEdit}
                                    status={
                                        form.errors.business_category
                                            ? { type: 'error', message: form.errors.business_category }
                                            : undefined
                                    }
                                />
                            </Grid>
                        </VStack>
                    </Card>

                    <Card padding={5}>
                        <VStack gap={4}>
                            <Heading level={3}>Kontak &amp; Lokasi</Heading>
                            <TextInput
                                label="Alamat"
                                value={form.data.address}
                                onChange={(value) => form.setData('address', value)}
                                placeholder="Jl. Merdeka No. 10"
                                isOptional
                                isDisabled={!canEdit}
                                status={
                                    form.errors.address ? { type: 'error', message: form.errors.address } : undefined
                                }
                            />
                            <Grid columns={{ minWidth: 240, max: 2 }} gap={5}>
                                <TextInput
                                    label="Kota / Kabupaten"
                                    value={form.data.city}
                                    onChange={(value) => form.setData('city', value)}
                                    placeholder="Surakarta"
                                    isOptional
                                    isDisabled={!canEdit}
                                    status={form.errors.city ? { type: 'error', message: form.errors.city } : undefined}
                                />
                                <TextInput
                                    label="Provinsi"
                                    value={form.data.province}
                                    onChange={(value) => form.setData('province', value)}
                                    placeholder="Jawa Tengah"
                                    isOptional
                                    isDisabled={!canEdit}
                                    status={
                                        form.errors.province
                                            ? { type: 'error', message: form.errors.province }
                                            : undefined
                                    }
                                />
                                <TextInput
                                    label="Kode Pos"
                                    value={form.data.postal_code}
                                    onChange={(value) => form.setData('postal_code', value)}
                                    placeholder="57141"
                                    inputMode="numeric"
                                    isOptional
                                    isDisabled={!canEdit}
                                    status={
                                        form.errors.postal_code
                                            ? { type: 'error', message: form.errors.postal_code }
                                            : undefined
                                    }
                                />
                                <TextInput
                                    label="Negara"
                                    value={form.data.country}
                                    onChange={(value) => form.setData('country', value)}
                                    placeholder="Indonesia"
                                    isOptional
                                    isDisabled={!canEdit}
                                    status={
                                        form.errors.country
                                            ? { type: 'error', message: form.errors.country }
                                            : undefined
                                    }
                                />
                                <TextInput
                                    label="Telepon"
                                    type="tel"
                                    value={form.data.phone}
                                    onChange={(value) => form.setData('phone', value)}
                                    placeholder="0271-xxxxxx"
                                    autoComplete="tel"
                                    isOptional
                                    isDisabled={!canEdit}
                                    status={
                                        form.errors.phone ? { type: 'error', message: form.errors.phone } : undefined
                                    }
                                />
                                <TextInput
                                    label="Email Perusahaan"
                                    type="email"
                                    value={form.data.email}
                                    onChange={(value) => form.setData('email', value)}
                                    placeholder="halo@perusahaan.com"
                                    autoComplete="email"
                                    isOptional
                                    isDisabled={!canEdit}
                                    status={
                                        form.errors.email ? { type: 'error', message: form.errors.email } : undefined
                                    }
                                />
                                <TextInput
                                    label="WhatsApp"
                                    type="tel"
                                    value={form.data.whatsapp}
                                    onChange={(value) => form.setData('whatsapp', value)}
                                    placeholder="08xxxxxxxxxx"
                                    autoComplete="tel"
                                    isOptional
                                    isDisabled={!canEdit}
                                    status={
                                        form.errors.whatsapp
                                            ? { type: 'error', message: form.errors.whatsapp }
                                            : undefined
                                    }
                                />
                                <TextInput
                                    label="Jam Operasional"
                                    value={form.data.operating_hours}
                                    onChange={(value) => form.setData('operating_hours', value)}
                                    placeholder="Senin–Sabtu 08.00–17.00"
                                    isOptional
                                    isDisabled={!canEdit}
                                    status={
                                        form.errors.operating_hours
                                            ? { type: 'error', message: form.errors.operating_hours }
                                            : undefined
                                    }
                                />
                            </Grid>
                            <TextInput
                                label="Tautan Google Maps"
                                type="url"
                                value={form.data.maps_url}
                                onChange={(value) => form.setData('maps_url', value)}
                                placeholder="https://maps.google.com/..."
                                description="Tautan lokasi perusahaan di Google Maps."
                                isOptional
                                isDisabled={!canEdit}
                                status={
                                    form.errors.maps_url ? { type: 'error', message: form.errors.maps_url } : undefined
                                }
                            />
                        </VStack>
                    </Card>

                    <Card padding={5}>
                        <VStack gap={4}>
                            <Heading level={3}>Logo &amp; Foto Perusahaan</Heading>
                            <Grid columns={{ minWidth: 260, max: 2 }} gap={5} align="start">
                                <VStack gap={3}>
                                    {tenant.logo_url ? (
                                        <img
                                            src={tenant.logo_url}
                                            alt={`Logo ${tenant.company_name}`}
                                            className="h-24 w-24 rounded-xl border border-line bg-surface object-contain"
                                        />
                                    ) : (
                                        <Text type="supporting" color="secondary">
                                            Logo belum diunggah.
                                        </Text>
                                    )}
                                    <FileInput
                                        label="Logo Perusahaan"
                                        value={form.data.logo}
                                        onChange={(files) => form.setData('logo', files instanceof File ? files : null)}
                                        accept="image/*"
                                        isOptional
                                        isDisabled={!canEdit}
                                        status={
                                            form.errors.logo ? { type: 'error', message: form.errors.logo } : undefined
                                        }
                                    />
                                </VStack>
                                <VStack gap={3}>
                                    {tenant.photo_url ? (
                                        <img
                                            src={tenant.photo_url}
                                            alt={`Foto ${tenant.company_name}`}
                                            className="h-24 w-40 rounded-xl border border-line object-cover"
                                        />
                                    ) : (
                                        <Text type="supporting" color="secondary">
                                            Foto perusahaan belum diunggah.
                                        </Text>
                                    )}
                                    <FileInput
                                        label="Foto Perusahaan"
                                        value={form.data.photo}
                                        onChange={(files) =>
                                            form.setData('photo', files instanceof File ? files : null)
                                        }
                                        accept="image/*"
                                        isOptional
                                        isDisabled={!canEdit}
                                        status={
                                            form.errors.photo
                                                ? { type: 'error', message: form.errors.photo }
                                                : undefined
                                        }
                                    />
                                </VStack>
                            </Grid>
                            <Text type="supporting" color="secondary">
                                Kosongkan pilihan berkas bila tidak ingin mengganti logo atau foto saat ini.
                            </Text>
                        </VStack>
                    </Card>

                    <HStack gap={2} wrap="wrap">
                        <Button label="Simpan Profil" type="submit" variant="primary" isLoading={form.processing} />
                        <Button label="Pratinjau Website" variant="secondary" href="/app/pratinjau" as={Link} />
                    </HStack>
                </VStack>
            </form>
        </AppLayout>
    );
}
