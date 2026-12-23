import { useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppLayout from '../../layouts/AppLayout';
import { useAppToast } from '../../lib/toast';
import type { BndEntitlement, BndTemplate, BndTenant, BndWebsite } from '../../types';

type Props = {
    tenant: BndTenant;
    website: BndWebsite;
    templates: BndTemplate[];
    entitlement: BndEntitlement;
    fonts: string[];
};

function isHexColor(value: string): boolean {
    return /^#[0-9a-fA-F]{6}$/.test(value);
}

function LockBadge() {
    return <Badge label="Butuh Business/Add-on" variant="warning" />;
}

export default function Appearance({ tenant, website, templates, entitlement, fonts }: Props) {
    const canEdit = entitlement.can_edit;
    const hasCustomColor = entitlement.features.includes('custom_color');
    const hasCustomFont = entitlement.features.includes('custom_font');
    const hasPremiumHero = entitlement.features.includes('premium_hero');
    const hasCustomBanner = entitlement.features.includes('custom_banner');
    const [publishing, setPublishing] = useState(false);

    const form = useForm({
        template_id: website.template_id,
        primary_color: hasCustomColor ? (website.primary_color ?? '') : '',
        secondary_color: hasCustomColor ? (website.secondary_color ?? '') : '',
        font_family: hasCustomFont ? website.font_family : '',
        default_theme_mode: website.default_theme_mode,
        hero_title: website.hero_title ?? '',
        hero_subtitle: website.hero_subtitle ?? '',
        hero_image: null as File | null,
        hero_cta_label: hasPremiumHero ? (website.hero_cta_label ?? '') : '',
        hero_cta_url: hasPremiumHero ? (website.hero_cta_url ?? '') : '',
        banner_text: hasCustomBanner ? (website.banner_text ?? '') : '',
    });

    const selectedTemplate = templates.find((template) => template.id === form.data.template_id);
    const primarySwatch = isHexColor(form.data.primary_color)
        ? form.data.primary_color
        : website.resolved_primary_color;
    const secondarySwatch = isHexColor(form.data.secondary_color)
        ? form.data.secondary_color
        : website.resolved_secondary_color;
    const canPublish = website.is_published || entitlement.website_online;

    const toast = useAppToast();

    function submit() {
        if (!canEdit) {
            toast.warning('Langganan tidak aktif', 'Perpanjang langganan untuk mengedit konten.');
            return;
        }
        form.post('/app/tampilan', { forceFormData: true, preserveScroll: true });
    }

    function togglePublish() {
        if (!canPublish) {
            toast.warning(
                'Langganan tidak aktif',
                'Website hanya dapat dipublikasikan saat langganan aktif. Perpanjang langganan untuk mempublikasikan website.',
            );
            return;
        }
        setPublishing(true);
        router.post('/app/tampilan/publish', {}, { preserveScroll: true, onFinish: () => setPublishing(false) });
    }

    return (
        <AppLayout title="Tampilan Website">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <Heading level={1}>Tampilan Website</Heading>
                    <Text type="body" color="secondary">
                        Atur template, warna, font, dan bagian utama website {tenant.company_name}.
                    </Text>
                </VStack>
                <Button label="Buka Pratinjau" variant="secondary" href="/app/pratinjau" as={Link} />
            </HStack>

            {!canEdit && (
                <Banner
                    status="warning"
                    title="Langganan tidak aktif"
                    description="Tampilan hanya dapat diubah saat langganan aktif. Perpanjang langganan untuk kembali mengedit."
                    endContent={<Button label="Perpanjang Langganan" size="sm" href="/app/langganan" as={Link} />}
                />
            )}

            <Card padding={5}>
                <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
                    <VStack gap={1}>
                        <HStack gap={2} vAlign="center" wrap="wrap">
                            <Heading level={3}>Status Publikasi</Heading>
                            <Badge
                                label={website.is_published ? 'Terpublikasi' : 'Draft'}
                                variant={website.is_published ? 'success' : 'neutral'}
                            />
                        </HStack>
                        <Text type="body" color="secondary">
                            {website.is_published
                                ? `Website dapat diakses publik di ${tenant.site_path}.`
                                : 'Website masih draft dan belum dapat diakses publik.'}
                        </Text>
                    </VStack>
                    <HStack gap={2} wrap="wrap">
                        <Button label="Pratinjau" variant="secondary" href="/app/pratinjau" as={Link} />
                        <Button
                            label={website.is_published ? 'Turunkan dari Publik' : 'Publikasikan Website'}
                            variant={website.is_published ? 'secondary' : 'primary'}
                            isLoading={publishing}
                            onClick={togglePublish}
                        />
                    </HStack>
                </HStack>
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
                            <Heading level={3}>Template</Heading>
                            <RadioList
                                label="Pilih Template"
                                value={String(form.data.template_id)}
                                onChange={(value) => form.setData('template_id', Number(value))}
                                isDisabled={!canEdit}
                                status={
                                    form.errors.template_id
                                        ? { type: 'error', message: form.errors.template_id }
                                        : undefined
                                }
                            >
                                {templates.map((template) => (
                                    <RadioListItem
                                        key={template.id}
                                        value={String(template.id)}
                                        align="start"
                                        // Baris pertama: nama + badge. Baris
                                        // kedua: swatch warna + deskripsi,
                                        // agar teks tidak terjepit di ponsel.
                                        label={
                                            <HStack gap={2} vAlign="center" wrap="wrap">
                                                <Text type="body" weight="semibold">
                                                    {template.name}
                                                </Text>
                                                {template.accessible ? (
                                                    <Badge label={template.tier_label} variant="info" />
                                                ) : (
                                                    <LockBadge />
                                                )}
                                            </HStack>
                                        }
                                        description={
                                            <HStack gap={2} vAlign="start">
                                                <HStack gap={1} className="shrink-0 pt-0.5">
                                                    <span
                                                        className="h-5 w-5 rounded-md border border-line"
                                                        style={{ backgroundColor: template.default_primary_color }}
                                                    />
                                                    <span
                                                        className="h-5 w-5 rounded-md border border-line"
                                                        style={{ backgroundColor: template.default_secondary_color }}
                                                    />
                                                </HStack>
                                                {template.description && (
                                                    <Text type="supporting" color="secondary" display="block">
                                                        {template.description}
                                                    </Text>
                                                )}
                                            </HStack>
                                        }
                                        isDisabled={!template.accessible}
                                    />
                                ))}
                            </RadioList>
                            {selectedTemplate && (
                                <Text type="supporting" color="secondary">
                                    Template terpilih: {selectedTemplate.name} ({selectedTemplate.tier_label}).
                                </Text>
                            )}
                        </VStack>
                    </Card>

                    <Card padding={5}>
                        <VStack gap={4}>
                            <HStack gap={2} vAlign="center" wrap="wrap">
                                <Heading level={3}>Warna &amp; Font</Heading>
                                {!hasCustomColor && <LockBadge />}
                            </HStack>
                            <Grid columns={{ minWidth: 260, max: 2 }} gap={5} align="start">
                                <VStack gap={2}>
                                    <HStack gap={3} vAlign="end">
                                        <span
                                            className="h-10 w-10 shrink-0 rounded-lg border border-line"
                                            style={{ backgroundColor: primarySwatch }}
                                        />
                                        <TextInput
                                            label="Warna Utama"
                                            value={
                                                hasCustomColor
                                                    ? form.data.primary_color
                                                    : website.resolved_primary_color
                                            }
                                            onChange={(value) => form.setData('primary_color', value)}
                                            placeholder="#1877F2"
                                            description="Format #RRGGBB. Kosongkan untuk warna bawaan template."
                                            isOptional
                                            isDisabled={!canEdit || !hasCustomColor}
                                            status={
                                                form.errors.primary_color
                                                    ? { type: 'error', message: form.errors.primary_color }
                                                    : undefined
                                            }
                                        />
                                    </HStack>
                                </VStack>
                                <VStack gap={2}>
                                    <HStack gap={3} vAlign="end">
                                        <span
                                            className="h-10 w-10 shrink-0 rounded-lg border border-line"
                                            style={{ backgroundColor: secondarySwatch }}
                                        />
                                        <TextInput
                                            label="Warna Sekunder"
                                            value={
                                                hasCustomColor
                                                    ? form.data.secondary_color
                                                    : website.resolved_secondary_color
                                            }
                                            onChange={(value) => form.setData('secondary_color', value)}
                                            placeholder="#0082FB"
                                            description="Format #RRGGBB. Kosongkan untuk warna bawaan template."
                                            isOptional
                                            isDisabled={!canEdit || !hasCustomColor}
                                            status={
                                                form.errors.secondary_color
                                                    ? { type: 'error', message: form.errors.secondary_color }
                                                    : undefined
                                            }
                                        />
                                    </HStack>
                                </VStack>
                            </Grid>
                            {!hasCustomColor && (
                                <Text type="supporting" color="secondary">
                                    Warna kustom membutuhkan paket Business/Professional atau add-on Custom Color. Warna
                                    saat ini mengikuti bawaan template.
                                </Text>
                            )}
                            <VStack gap={2}>
                                <HStack gap={2} vAlign="center" wrap="wrap">
                                    <Text type="body" weight="semibold">
                                        Font Website
                                    </Text>
                                    {!hasCustomFont && <LockBadge />}
                                </HStack>
                                <Selector
                                    label="Font"
                                    value={hasCustomFont ? form.data.font_family || null : website.font_family}
                                    hasClear
                                    placeholder="Pilih font"
                                    options={fonts.map((font) => ({ value: font, label: font }))}
                                    onChange={(value) => form.setData('font_family', value ?? '')}
                                    isDisabled={!canEdit || !hasCustomFont}
                                    status={
                                        form.errors.font_family
                                            ? { type: 'error', message: form.errors.font_family }
                                            : undefined
                                    }
                                />
                                {!hasCustomFont && (
                                    <Text type="supporting" color="secondary">
                                        Font kustom membutuhkan paket Business/Professional atau add-on Custom Font.
                                    </Text>
                                )}
                            </VStack>
                            <VStack gap={2}>
                                <Selector
                                    label="Mode Tampilan Bawaan"
                                    value={form.data.default_theme_mode}
                                    options={[
                                        { value: 'auto', label: 'Otomatis (ikuti perangkat pengunjung)' },
                                        { value: 'light', label: 'Terang' },
                                        { value: 'dark', label: 'Gelap' },
                                    ]}
                                    onChange={(value) =>
                                        form.setData(
                                            'default_theme_mode',
                                            (value ?? 'auto') as 'auto' | 'light' | 'dark',
                                        )
                                    }
                                    isDisabled={!canEdit}
                                    status={
                                        form.errors.default_theme_mode
                                            ? { type: 'error', message: form.errors.default_theme_mode }
                                            : undefined
                                    }
                                />
                                <Text type="supporting" color="secondary">
                                    Mode awal saat pengunjung pertama membuka website. Pengunjung dapat menggantinya
                                    lewat tombol Mode gelap di website Anda, dan pilihan mereka tersimpan di perangkat
                                    mereka.
                                </Text>
                            </VStack>
                        </VStack>
                    </Card>

                    <Card padding={5}>
                        <VStack gap={4}>
                            <Heading level={3}>Bagian Utama (Hero)</Heading>
                            <TextInput
                                label="Judul Hero"
                                value={form.data.hero_title}
                                onChange={(value) => form.setData('hero_title', value)}
                                placeholder="Selamat datang di perusahaan kami"
                                isOptional
                                isDisabled={!canEdit}
                                status={
                                    form.errors.hero_title
                                        ? { type: 'error', message: form.errors.hero_title }
                                        : undefined
                                }
                            />
                            <TextArea
                                label="Subjudul Hero"
                                value={form.data.hero_subtitle}
                                onChange={(value) => form.setData('hero_subtitle', value)}
                                placeholder="Penjelasan singkat tentang perusahaan Anda."
                                rows={3}
                                isOptional
                                isDisabled={!canEdit}
                                status={
                                    form.errors.hero_subtitle
                                        ? { type: 'error', message: form.errors.hero_subtitle }
                                        : undefined
                                }
                            />
                            <VStack gap={3}>
                                <HStack gap={2} vAlign="center" wrap="wrap">
                                    <Text type="body" weight="semibold">
                                        Gambar &amp; Tombol Hero
                                    </Text>
                                    {!hasPremiumHero && <LockBadge />}
                                </HStack>
                                {website.hero_image_url && (
                                    <img
                                        src={website.hero_image_url}
                                        alt="Gambar hero saat ini"
                                        className="h-32 w-56 rounded-xl border border-line object-cover"
                                    />
                                )}
                                <FileInput
                                    label="Gambar Hero"
                                    value={form.data.hero_image}
                                    onChange={(files) =>
                                        form.setData('hero_image', files instanceof File ? files : null)
                                    }
                                    accept="image/*"
                                    isOptional
                                    isDisabled={!canEdit || !hasPremiumHero}
                                    status={
                                        form.errors.hero_image
                                            ? { type: 'error', message: form.errors.hero_image }
                                            : undefined
                                    }
                                />
                                <Grid columns={{ minWidth: 240, max: 2 }} gap={5}>
                                    <TextInput
                                        label="Teks Tombol Hero"
                                        value={form.data.hero_cta_label}
                                        onChange={(value) => form.setData('hero_cta_label', value)}
                                        placeholder="Hubungi Kami"
                                        isOptional
                                        isDisabled={!canEdit || !hasPremiumHero}
                                        status={
                                            form.errors.hero_cta_label
                                                ? { type: 'error', message: form.errors.hero_cta_label }
                                                : undefined
                                        }
                                    />
                                    <TextInput
                                        label="Tautan Tombol Hero"
                                        value={form.data.hero_cta_url}
                                        onChange={(value) => form.setData('hero_cta_url', value)}
                                        placeholder="https://wa.me/62..."
                                        isOptional
                                        isDisabled={!canEdit || !hasPremiumHero}
                                        status={
                                            form.errors.hero_cta_url
                                                ? { type: 'error', message: form.errors.hero_cta_url }
                                                : undefined
                                        }
                                    />
                                </Grid>
                                {!hasPremiumHero && (
                                    <Text type="supporting" color="secondary">
                                        Gambar hero dan tombol CTA membutuhkan paket Business/Professional atau add-on
                                        Premium Hero.
                                    </Text>
                                )}
                            </VStack>
                        </VStack>
                    </Card>

                    <Card padding={5}>
                        <VStack gap={3}>
                            <HStack gap={2} vAlign="center" wrap="wrap">
                                <Heading level={3}>Banner Pengumuman</Heading>
                                {!hasCustomBanner && <LockBadge />}
                            </HStack>
                            <TextInput
                                label="Teks Banner"
                                value={form.data.banner_text}
                                onChange={(value) => form.setData('banner_text', value)}
                                placeholder="Promo spesial bulan ini!"
                                description="Tampil di bagian atas website. Kosongkan untuk menyembunyikan banner."
                                isOptional
                                isDisabled={!canEdit || !hasCustomBanner}
                                status={
                                    form.errors.banner_text
                                        ? { type: 'error', message: form.errors.banner_text }
                                        : undefined
                                }
                            />
                            {!hasCustomBanner && (
                                <Text type="supporting" color="secondary">
                                    Banner pengumuman membutuhkan paket Business/Professional atau add-on Custom Banner.
                                </Text>
                            )}
                        </VStack>
                    </Card>

                    <HStack gap={2} wrap="wrap">
                        <Button label="Simpan Tampilan" type="submit" variant="primary" isLoading={form.processing} />
                        <Button label="Lihat Pratinjau" variant="secondary" href="/app/pratinjau" as={Link} />
                    </HStack>
                </VStack>
            </form>
        </AppLayout>
    );
}
