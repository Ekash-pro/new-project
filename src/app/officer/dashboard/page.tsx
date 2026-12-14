import { requirePageRole } from '@/lib/routeGuards';
import OfficerDashboardClient from '@/components/views/OfficerDashboardClient';

export const dynamic = 'force-dynamic';

export default async function OfficerDashboardPage() {
  const user = await requirePageRole('election_officer');
  return <OfficerDashboardClient user={user} />;
}
