import { requirePageRole } from '@/lib/routeGuards';
import NotificationsView from '@/components/views/NotificationsView';

export const dynamic = 'force-dynamic';

export default async function AdminNotificationsPage() {
  const user = await requirePageRole('admin');
  return <NotificationsView user={user} />;
}
