import NotificationsPanel from '../../components/NotificationsPanel';
import AppLayout from '../../layouts/AppLayout';
import type { BndNotification, BndTenant, Paginator } from '../../types';

type Props = {
    tenant: BndTenant;
    notifications: Paginator<BndNotification>;
    base_path: string;
    scope_label: string;
};

export default function Notifications({ notifications, base_path, scope_label }: Props) {
    return (
        <AppLayout title="Notifikasi">
            <NotificationsPanel notifications={notifications} basePath={base_path} scopeLabel={scope_label} />
        </AppLayout>
    );
}
