import { Link } from '@inertiajs/react';
import { Pagination } from '@astryxdesign/core/Pagination';

import type { Paginator } from '../types';

export default function PaginationBar<T>({ paginator }: { paginator: Paginator<T> }) {
    if (paginator.last_page <= 1) {
        return null;
    }

    return (
        <Pagination
            page={paginator.current_page}
            totalPages={paginator.last_page}
            totalItems={paginator.total}
            pageSize={paginator.per_page}
            onChange={() => undefined}
            getPageHref={(page) => {
                const link = paginator.links.find((item) => item.label === String(page) && item.url);
                return link?.url ?? paginator.first_page_url ?? '#';
            }}
            as={Link}
            label="Navigasi halaman"
        />
    );
}
