import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    type ComponentType,
    type ReactNode,
} from 'react';
import { router } from '@inertiajs/react';

/**
 * SweetAlert-style feedback built on Astryx Toast + AlertDialog,
 * with both implementations lazy-loaded (JS diet):
 *
 * - useAppToast(): success / error / warning / info toasts. The
 *   Astryx Toast chunk (lib/toast-impl) is fetched on the first
 *   toast; anything shown before it arrives is queued and flushed
 *   in order, so flash toasts are never lost. If the chunk load
 *   fails, the queue is KEPT and the next toast retries the load
 *   once (each subsequent toast is one more retry): FlashToasts
 *   marks a flash handled when it enqueues it, so dropping the
 *   queue would lose that flash permanently.
 * - FlashToasts: converts Inertia flash (success/error/info/warning)
 *   and the legacy session `status` into toasts, once per visit.
 * - useConfirm(): promise-based confirm dialog; the AlertDialog
 *   chunk (lib/confirm-dialog) loads before the dialog opens, so
 *   the focus trap is ready. preloadFeedback() warms both chunks
 *   at idle on admin surfaces where they are used constantly.
 *   Latest call wins: invoking confirm while a previous one is
 *   still loading or open resolves the previous promise false
 *   (treated as cancel — its destructive action never runs)
 *   instead of leaving it pending forever.
 *
 * This shell renders nothing on the server and nothing on first
 * client paint (impl components mount only after a toast/confirm),
 * so SSR and hydration trees stay identical.
 */

export type AppToastVariant = 'success' | 'error' | 'warning' | 'info';

export type ShowAppToast = (variant: AppToastVariant, title: string, description?: string) => void;

export type AppToast = {
    success: (title: string, description?: string) => void;
    error: (title: string, description?: string) => void;
    warning: (title: string, description?: string) => void;
    info: (title: string, description?: string) => void;
};

export type ConfirmOptions = {
    title: string;
    description: string;
    actionLabel: string;
    cancelLabel?: string;
    variant?: 'destructive' | 'primary';
};

type ToastImplComponent = ComponentType<{ register: (show: ShowAppToast) => void }>;
type ConfirmDialogComponent = ComponentType<{
    options: ConfirmOptions;
    onClose: (confirmed: boolean) => void;
}>;

const ToastContext = createContext<ShowAppToast | null>(null);
const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null);

/** Warm the lazy toast + confirm chunks (admin idle preload). */
export function preloadFeedback(): void {
    void import('./toast-impl').catch(() => undefined);
    void import('./confirm-dialog').catch(() => undefined);
}

export function useAppToast(): AppToast {
    const show = useContext(ToastContext);
    if (!show) {
        throw new Error('useAppToast harus dipakai di dalam ConfirmProvider');
    }
    return {
        success: useCallback((title: string, description?: string) => show('success', title, description), [show]),
        error: useCallback((title: string, description?: string) => show('error', title, description), [show]),
        warning: useCallback((title: string, description?: string) => show('warning', title, description), [show]),
        info: useCallback((title: string, description?: string) => show('info', title, description), [show]),
    };
}

const STATUS_MESSAGES: Record<string, { variant: AppToastVariant; title: string; description?: string }> = {
    'verification-link-sent': {
        variant: 'info',
        title: 'Link verifikasi terkirim',
        description: 'Periksa kotak masuk email Anda untuk memverifikasi akun.',
    },
    'password-updated': { variant: 'success', title: 'Password berhasil diperbarui.' },
    'password-reset-link-sent': {
        variant: 'info',
        title: 'Link reset password terkirim',
        description: 'Periksa kotak masuk email Anda untuk mengatur ulang password.',
    },
    'password-reset': {
        variant: 'success',
        title: 'Password berhasil diatur ulang.',
        description: 'Silakan masuk dengan password baru Anda.',
    },
    'email-verified': { variant: 'success', title: 'Email berhasil diverifikasi.' },
    'profile-updated': { variant: 'success', title: 'Profil berhasil diperbarui.' },
};

type FlashPage = {
    url?: string;
    flash?: Record<string, unknown>;
    props?: { status?: unknown };
};

/** Converts Inertia flash + legacy session status into toasts, once per visit. */
export function FlashToasts() {
    const toast = useAppToast();
    const handled = useRef<Set<string>>(new Set());
    const visitSeq = useRef(0);

    useEffect(() => {
        const showFor = (page: FlashPage, seq: number) => {
            const flash = page.flash ?? {};
            const status = page.props?.status;
            const key = [seq, page.url, flash.success, flash.error, flash.info, flash.warning, status].join('|');
            if (handled.current.has(key)) {
                return;
            }
            handled.current.add(key);

            if (typeof flash.success === 'string' && flash.success !== '') {
                toast.success(flash.success);
            }
            if (typeof flash.error === 'string' && flash.error !== '') {
                toast.error(flash.error);
            }
            if (typeof flash.warning === 'string' && flash.warning !== '') {
                toast.warning(flash.warning);
            }
            if (typeof flash.info === 'string' && flash.info !== '') {
                toast.info(flash.info);
            }
            if (typeof status === 'string' && status !== '') {
                const mapped = STATUS_MESSAGES[status];
                if (mapped) {
                    toast[mapped.variant](mapped.title, mapped.description);
                } else {
                    toast.success(status);
                }
            }
        };

        // Initial page: read the embedded Inertia page payload (this
        // component lives outside the Inertia App, so usePage is unavailable).
        const script = document.querySelector('script[data-page="app"]');
        if (script?.textContent) {
            try {
                showFor(JSON.parse(script.textContent) as FlashPage, 0);
            } catch {
                // Non-JSON payload: nothing to toast.
            }
        }

        // `navigate` alone misses form posts that redirect back to the
        // same URL (e.g. forgot-password): Inertia fires `success` for
        // those visits. Listen to both and dedupe per visit sequence,
        // incremented on every `start`, so the same flash is toasted
        // exactly once per submission yet again on the next one.
        const offStart = router.on('start', () => {
            visitSeq.current += 1;
        });
        const offNavigate = router.on('navigate', (event) => {
            showFor(event.detail.page as FlashPage, visitSeq.current);
        });
        const offSuccess = router.on('success', (event) => {
            showFor(event.detail.page as FlashPage, visitSeq.current);
        });

        return () => {
            offStart();
            offNavigate();
            offSuccess();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return null;
}

type ConfirmState = {
    options: ConfirmOptions;
    resolve: (confirmed: boolean) => void;
    Dialog: ConfirmDialogComponent;
} | null;

export function ConfirmProvider({ children }: { children: ReactNode }) {
    const [confirmState, setConfirmState] = useState<ConfirmState>(null);
    const [ToastImpl, setToastImpl] = useState<ToastImplComponent | null>(null);
    const toastQueue = useRef<{ variant: AppToastVariant; title: string; description?: string }[]>([]);
    const toastShow = useRef<ShowAppToast | null>(null);
    const toastLoading = useRef(false);

    const showToast = useCallback<ShowAppToast>((variant, title, description) => {
        if (toastShow.current) {
            toastShow.current(variant, title, description);
            return;
        }
        // Queue until the lazy impl registers; flash toasts shown
        // during first paint must never be lost.
        toastQueue.current.push({ variant, title, description });
        if (!toastLoading.current) {
            toastLoading.current = true;
            import('./toast-impl')
                .then((mod) => setToastImpl(() => mod.default))
                .catch(() => {
                    // Chunk failed: keep the queue and clear the
                    // loading flag so the NEXT toast retries the
                    // load once. Dropping the queue would lose
                    // flash toasts permanently — FlashToasts has
                    // already marked them handled. Replaying them
                    // alongside that next toast is the lesser evil
                    // vs silently swallowing an error/success.
                    toastLoading.current = false;
                });
        }
    }, []);

    const registerToast = useCallback((show: ShowAppToast) => {
        toastShow.current = show;
        const queued = toastQueue.current;
        toastQueue.current = [];
        for (const item of queued) {
            show(item.variant, item.title, item.description);
        }
    }, []);

    // Latest-wins guard: a second confirm() while the first is
    // loading or open supersedes it. Without this the overwritten
    // promise never resolves and its caller hangs forever.
    const confirmSeq = useRef(0);
    const pendingConfirm = useRef<((confirmed: boolean) => void) | null>(null);

    const confirm = useCallback((options: ConfirmOptions) => {
        pendingConfirm.current?.(false);
        pendingConfirm.current = null;
        setConfirmState(null);
        const seq = ++confirmSeq.current;
        return new Promise<boolean>((resolve) => {
            pendingConfirm.current = resolve;
            // Load the dialog chunk first: the focus trap must be
            // ready before the dialog opens. A failed load resolves
            // false — the destructive action simply does not run.
            // A superseded load (seq moved on) must not reopen a
            // dialog whose promise already resolved false.
            import('./confirm-dialog')
                .then((mod) => {
                    if (confirmSeq.current === seq) {
                        setConfirmState({ options, resolve, Dialog: mod.default });
                    }
                })
                .catch(() => {
                    if (confirmSeq.current === seq) {
                        pendingConfirm.current = null;
                    }
                    resolve(false);
                });
        });
    }, []);

    const closeConfirm = useCallback(
        (confirmed: boolean) => {
            pendingConfirm.current = null;
            confirmState?.resolve(confirmed);
            setConfirmState(null);
        },
        [confirmState],
    );

    const ConfirmDialog = confirmState?.Dialog;

    return (
        <ToastContext.Provider value={showToast}>
            <ConfirmContext.Provider value={confirm}>
                {children}
                {ToastImpl && <ToastImpl register={registerToast} />}
                {confirmState && ConfirmDialog && (
                    <ConfirmDialog options={confirmState.options} onClose={closeConfirm} />
                )}
            </ConfirmContext.Provider>
        </ToastContext.Provider>
    );
}

export function useConfirm(): (options: ConfirmOptions) => Promise<boolean> {
    const confirm = useContext(ConfirmContext);
    if (!confirm) {
        throw new Error('useConfirm harus dipakai di dalam ConfirmProvider');
    }
    return confirm;
}
