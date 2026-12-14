import { requirePageRole } from '@/lib/routeGuards';
import MonitoringView from '@/components/views/MonitoringView';

export const dynamic = 'force-dynamic';

export default async function AdminMonitoringPage({
  searchParams,
}: {
  searchParams: Promise<{ election_id?: string }>;
}) {
  const user = await requirePageRole('admin');
  const sp = await searchParams;
  return <MonitoringView user={user} initialElectionId={Number(sp.election_id || 0)} />;
}
