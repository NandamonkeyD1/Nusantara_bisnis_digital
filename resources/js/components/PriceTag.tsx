import { Text } from '@astryxdesign/core/Text';

/**
 * Price that never breaks mid-word: bold amount + small suffix on one
 * nowrap, tabular-nums line (e.g. "Rp10.000 /bulan").
 */
export default function PriceTag({
    amount,
    suffix,
    size = 'md',
}: {
    amount: string;
    suffix?: string;
    size?: 'sm' | 'md' | 'lg';
}) {
    const amountType = size === 'lg' ? 'large' : 'body';
    return (
        <span className="inline-flex items-baseline gap-1 whitespace-nowrap tabular-nums">
            <Text type={amountType} weight="bold">
                {amount}
            </Text>
            {suffix && (
                <Text type="supporting" color="secondary">
                    {suffix}
                </Text>
            )}
        </span>
    );
}
