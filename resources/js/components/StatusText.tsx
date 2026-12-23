import { HStack } from '@astryxdesign/core/Stack';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';

export type StatusTone = 'success' | 'warning' | 'error' | 'accent' | 'neutral';

/**
 * Status berulang per baris tabel: titik status + teks, bukan Badge
 * solid di setiap sel (pola resmi Astryx Table).
 */
export default function StatusText({ label, tone = 'neutral' }: { label: string; tone?: StatusTone }) {
    return (
        <HStack gap={2} vAlign="center">
            <StatusDot variant={tone} label={label} />
            <Text type="body">{label}</Text>
        </HStack>
    );
}

export const invoiceStatusTones: Record<string, StatusTone> = {
    pending_payment: 'warning',
    waiting_verification: 'accent',
    verified: 'success',
    rejected: 'error',
    expired: 'neutral',
    refunded: 'neutral',
};

export const tenantStatusTones: Record<string, StatusTone> = {
    active: 'success',
    suspended: 'warning',
    terminated: 'error',
};

export const subscriptionStatusTones: Record<string, StatusTone> = {
    active: 'success',
    trial: 'accent',
    grace: 'warning',
    past_due: 'warning',
    pending_payment: 'warning',
    waiting_verification: 'accent',
    expired: 'error',
    suspended: 'warning',
    cancelled: 'neutral',
    none: 'neutral',
};
