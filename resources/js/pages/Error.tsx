import { Link } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { VStack } from '@astryxdesign/core/Stack';

import BrandLogo from '../components/BrandLogo';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

const MESSAGES: Record<number, { title: string; description: string }> = {
    403: {
        title: 'Akses Ditolak',
        description: 'Anda tidak memiliki izin untuk membuka halaman ini.',
    },
    404: {
        title: 'Halaman Tidak Ditemukan',
        description: 'Halaman yang Anda cari tidak ada atau sudah dipindahkan.',
    },
    419: {
        title: 'Sesi Kedaluwarsa',
        description: 'Sesi Anda sudah berakhir. Muat ulang halaman lalu coba lagi.',
    },
    429: {
        title: 'Terlalu Banyak Permintaan',
        description: 'Permintaan Anda terlalu sering. Tunggu sebentar lalu coba lagi.',
    },
    500: {
        title: 'Terjadi Kesalahan',
        description: 'Server kami mengalami gangguan. Coba lagi beberapa saat.',
    },
    503: {
        title: 'Sedang Pemeliharaan',
        description: 'Layanan sedang dalam pemeliharaan. Coba lagi beberapa saat.',
    },
};

export default function Error({ error }: Props) {
    const mapped = MESSAGES[error.status];
    return (
        <VStack hAlign="center" vAlign="center" minHeight="100dvh" padding={6} gap={5}>
            <BrandLogo />
            <EmptyState
                title={mapped ? `${error.status} — ${mapped.title}` : `${error.status}`}
                description={mapped?.description ?? error.message}
                actions={<Button label="Kembali ke Beranda" variant="primary" href="/" as={Link} />}
            />
        </VStack>
    );
}
