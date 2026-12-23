import { Card } from '@astryxdesign/core/Card';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
    BuildingStorefrontIcon,
    ChartBarIcon,
    CheckBadgeIcon,
    MapPinIcon,
    PhotoIcon,
    StarIcon,
    UsersIcon,
} from '@heroicons/react/24/outline';
import type { ComponentType, ReactNode, SVGProps } from 'react';

import { useCountUp } from '../lib/motion';

export type StatTone = 'gold' | 'green' | 'blue' | 'purple' | 'teal';

const TONE_ICON_COLOR: Record<StatTone, 'yellow' | 'green' | 'blue' | 'purple' | 'teal'> = {
    gold: 'yellow',
    green: 'green',
    blue: 'blue',
    purple: 'purple',
    teal: 'teal',
};

const TONE_TILE: Record<StatTone, string> = {
    gold: 'bg-dawn-soft',
    green: 'bg-(--color-background-green)',
    blue: 'bg-(--color-background-blue)',
    purple: 'bg-(--color-background-purple)',
    teal: 'bg-(--color-background-teal)',
};

export const statIcons: Record<string, ComponentType<SVGProps<SVGSVGElement>>> = {
    store: BuildingStorefrontIcon,
    chart: ChartBarIcon,
    check: CheckBadgeIcon,
    users: UsersIcon,
    photo: PhotoIcon,
    pin: MapPinIcon,
    star: StarIcon,
};

/**
 * Pisahkan nilai statistik menjadi awalan (mis. "Rp"), angka, dan
 * akhiran agar angka bisa di-count-up tanpa mengubah format tampilannya.
 * Mengembalikan null bila nilai tidak mengandung angka.
 */
function parseStatValue(value: string): { prefix: string; amount: number; suffix: string } | null {
    const match = value.match(/^(\D*?)([\d][\d.]*)(\D*)$/);
    if (!match) {
        return null;
    }
    const amount = Number(match[2].replace(/\./g, ''));
    if (!Number.isFinite(amount)) {
        return null;
    }
    return { prefix: match[1], amount, suffix: match[3] };
}

/**
 * Tile metrik dashboard: label satu baris + ikon bertinta, nilai besar
 * (ber-count-up saat masuk viewport), catatan pendukung, dan slot aksi
 * terpisah (tombol ghost) agar tinggi kartu dalam satu grid seragam.
 * Spacing internal rapat: nilai langsung di bawah label.
 */
export default function StatCard({
    label,
    value,
    note,
    action,
    tone = 'gold',
    icon,
}: {
    label: string;
    value: string;
    note?: ReactNode;
    action?: ReactNode;
    tone?: StatTone;
    icon?: ComponentType<SVGProps<SVGSVGElement>>;
}) {
    const parsed = parseStatValue(value);
    const countRef = useCountUp(parsed?.amount ?? 0, {
        format: (current) =>
            parsed ? `${parsed.prefix}${Math.round(current).toLocaleString('id-ID')}${parsed.suffix}` : value,
    });

    return (
        <Card padding={5} elevation="low" height="100%">
            <VStack gap={2} className="h-full">
                <HStack gap={3} hAlign="between" vAlign="start">
                    <Text type="body" color="secondary" weight="medium" maxLines={2} className="min-w-0 flex-1">
                        {label}
                    </Text>
                    {icon && (
                        <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${TONE_TILE[tone]}`}
                        >
                            <Icon icon={icon} size="md" color={TONE_ICON_COLOR[tone]} />
                        </span>
                    )}
                </HStack>
                <Text
                    type={value.length >= 9 ? 'large' : value.length >= 7 ? 'display-3' : 'display-2'}
                    size={value.length >= 13 ? 'xl' : value.length >= 9 ? '2xl' : undefined}
                    weight="bold"
                    hasTabularNumbers
                    textWrap="nowrap"
                    maxLines={1}
                    className="min-w-0"
                >
                    {parsed ? (
                        <span ref={countRef} className="tabular-nums">
                            {value}
                        </span>
                    ) : (
                        value
                    )}
                </Text>
                {note && (
                    <Text type="supporting" color="secondary" display="block" maxLines={2}>
                        {note}
                    </Text>
                )}
                {action}
            </VStack>
        </Card>
    );
}
