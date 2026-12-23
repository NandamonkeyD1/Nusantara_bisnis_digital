import { useEffect } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useToast } from '@astryxdesign/core/Toast';
import {
    CheckCircleIcon,
    ExclamationCircleIcon,
    ExclamationTriangleIcon,
    InformationCircleIcon,
} from '@heroicons/react/24/outline';

import type { AppToastVariant, ShowAppToast } from './toast';

/**
 * Implementasi toast Astryx yang dimuat malas (diet JS): modul ini
 * hanya diambil saat toast pertama benar-benar ditampilkan (atau
 * di-preload idle di layout admin), sehingga halaman publik/login
 * tanpa flash tidak membayar chunk Toast + ikon variannya.
 * Mengimpor useToast mendaftarkan viewport ke outlet LayerProvider
 * (konfigurasi topEnd/maxVisible dari with-app.tsx tetap berlaku).
 */

const VARIANT_META: Record<
    AppToastVariant,
    { icon: typeof CheckCircleIcon; circleClass: string; barClass: string; defaultTitle: string; duration: number }
> = {
    success: {
        icon: CheckCircleIcon,
        circleClass: 'bg-success-soft text-success-text',
        barClass: 'bg-success',
        defaultTitle: 'Berhasil',
        duration: 4500,
    },
    error: {
        icon: ExclamationCircleIcon,
        circleClass: 'bg-error-soft text-error-text',
        barClass: 'bg-error',
        defaultTitle: 'Gagal',
        duration: 6000,
    },
    warning: {
        icon: ExclamationTriangleIcon,
        circleClass: 'bg-warning-soft text-warning-text',
        barClass: 'bg-warning',
        defaultTitle: 'Perhatian',
        duration: 5500,
    },
    info: {
        icon: InformationCircleIcon,
        circleClass: 'bg-info-soft text-info-text',
        barClass: 'bg-info',
        defaultTitle: 'Info',
        duration: 4500,
    },
};

export default function ToastImpl({ register }: { register: (show: ShowAppToast) => void }) {
    const showToast = useToast();

    useEffect(() => {
        register((variant, title, description) => {
            const meta = VARIANT_META[variant];
            const VariantIcon = meta.icon;
            showToast({
                body: description ? `${title} — ${description}` : title,
                type: variant === 'error' ? 'error' : 'info',
                isAutoHide: true,
                autoHideDuration: meta.duration,
                uniqueID: `${variant}:${title}`,
                renderContent: ({ dismiss, autoHideDuration }) => (
                    <VStack gap={2} className="min-w-0">
                        <HStack gap={3} vAlign="start">
                            <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${meta.circleClass}`}
                            >
                                <VariantIcon className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <VStack gap={0} className="min-w-0 flex-1">
                                <Text type="body" weight="semibold" display="block">
                                    {title || meta.defaultTitle}
                                </Text>
                                {description && (
                                    <Text
                                        type="supporting"
                                        color={variant === 'error' ? undefined : 'secondary'}
                                        display="block"
                                        className={variant === 'error' ? 'text-on-error opacity-85' : undefined}
                                    >
                                        {description}
                                    </Text>
                                )}
                            </VStack>
                            <Button
                                label="Tutup notifikasi"
                                variant="ghost"
                                size="sm"
                                isIconOnly
                                icon={<Icon icon="close" size="sm" />}
                                onClick={dismiss}
                            />
                        </HStack>
                        <span
                            className={`block h-1 overflow-hidden rounded-full ${variant === 'error' ? 'bg-on-error/30' : 'bg-muted'}`}
                        >
                            <span
                                className={`bnd-toast-progress block h-full rounded-full ${meta.barClass}`}
                                style={{ animationDuration: `${autoHideDuration}ms` }}
                            />
                        </span>
                    </VStack>
                ),
            });
        });
    }, [register, showToast]);

    return null;
}
