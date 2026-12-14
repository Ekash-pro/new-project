import { requirePageRole } from '@/lib/routeGuards';
import NotificationsView from '@/components/views/NotificationsView';

export const dynamic = 'force-dynamic';

export default async function VoterNotificationsPage() {
  const user = await requirePageRole('voter');
  return <NotificationsView user={user} />;
}
