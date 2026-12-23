import type { ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import { BreadcrumbItem, Breadcrumbs } from '@astryxdesign/core/Breadcrumbs';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';

export type Crumb = { label: string; href?: string };

export default function PageHeader({
    title,
    description,
    actions,
    breadcrumbs,
}: {
    title: string;
    description?: ReactNode;
    actions?: ReactNode;
    breadcrumbs?: Crumb[];
}) {
    return (
        <VStack gap={3}>
            {breadcrumbs && breadcrumbs.length > 0 && (
                <Breadcrumbs variant="supporting" label="Jejak halaman">
                    {breadcrumbs.map((crumb, index) =>
                        index === breadcrumbs.length - 1 ? (
                            <BreadcrumbItem key={crumb.label} isCurrent>
                                {crumb.label}
                            </BreadcrumbItem>
                        ) : (
                            <BreadcrumbItem key={crumb.label} href={crumb.href} as={Link}>
                                {crumb.label}
                            </BreadcrumbItem>
                        ),
                    )}
                </Breadcrumbs>
            )}
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1} className="min-w-0">
                    <Heading level={1}>{title}</Heading>
                    {description && (
                        <Text type="body" color="secondary">
                            {description}
                        </Text>
                    )}
                </VStack>
                {actions}
            </HStack>
        </VStack>
    );
}
