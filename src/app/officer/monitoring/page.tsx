import { requirePageRole } from '@/lib/routeGuards';
import MonitoringView from '@/components/views/MonitoringView';

export const dynamic = 'force-dynamic';

export default async function OfficerMonitoringPage({ searchParams }: { searchParams: Promise<{ election_id?: string }> }) {
  const user = await requirePageRole('election_officer');
  const sp = await searchParams;
  return <MonitoringView user={user} initialElectionId={Number(sp.election_id || 0)} />;
}
