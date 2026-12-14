import { requirePageRole } from '@/lib/routeGuards';
import NotificationsView from '@/components/views/NotificationsView';

export const dynamic = 'force-dynamic';

export default async function CandidateNotificationsPage() {
  const user = await requirePageRole('candidate');
  return <NotificationsView user={user} />;
}
