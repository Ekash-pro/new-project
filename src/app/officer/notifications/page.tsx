import { requirePageRole } from '@/lib/routeGuards';
import NotificationsView from '@/components/views/NotificationsView';

export const dynamic = 'force-dynamic';

export default async function OfficerNotificationsPage() {
  const user = await requirePageRole('election_officer');
  return <NotificationsView user={user} />;
}
