import NotificationsPanel from '../../components/NotificationsPanel';
import AppLayout from '../../layouts/AppLayout';
import type { BndNotification, Paginator } from '../../types';

type Props = {
    notifications: Paginator<BndNotification>;
    base_path: string;
    scope_label: string;
};

export default function Notifications({ notifications, base_path, scope_label }: Props) {
    return (
        <AppLayout title="Notifikasi Super Admin">
            <NotificationsPanel notifications={notifications} basePath={base_path} scopeLabel={scope_label} />
        </AppLayout>
    );
}
