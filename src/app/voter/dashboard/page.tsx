import { requirePageRole } from '@/lib/routeGuards';
import VoterDashboardClient from '@/components/views/VoterDashboardClient';

export const dynamic = 'force-dynamic';

export default async function VoterDashboardPage() {
  const user = await requirePageRole('voter');
  return <VoterDashboardClient user={user} />;
}
