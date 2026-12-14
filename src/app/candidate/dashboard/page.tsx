import { requirePageRole } from '@/lib/routeGuards';
import CandidateDashboardClient from '@/components/views/CandidateDashboardClient';

export const dynamic = 'force-dynamic';

export default async function CandidateDashboardPage() {
  const user = await requirePageRole('candidate');
  return <CandidateDashboardClient user={user} />;
}
