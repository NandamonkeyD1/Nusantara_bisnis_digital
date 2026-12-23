import { AlertDialog } from '@astryxdesign/core/AlertDialog';

import type { ConfirmOptions } from './toast';

/**
 * Dialog konfirmasi Astryx yang dimuat malas (diet JS): chunk
 * AlertDialog hanya diambil saat useConfirm() pertama dipanggil
 * (atau di-preload idle di layout admin), bukan di setiap halaman
 * publik/login. Provider menunggu chunk ini sebelum membuka
 * dialog, jadi focus trap selalu siap sebelum dialog tampil.
 */
export default function ConfirmDialog({
    options,
    onClose,
}: {
    options: ConfirmOptions;
    onClose: (confirmed: boolean) => void;
}) {
    return (
        <AlertDialog
            isOpen
            onOpenChange={(isOpen) => {
                if (!isOpen) {
                    onClose(false);
                }
            }}
            title={options.title}
            description={options.description}
            actionLabel={options.actionLabel}
            cancelLabel={options.cancelLabel ?? 'Batal'}
            actionVariant={options.variant ?? 'destructive'}
            onAction={() => onClose(true)}
        />
    );
}
