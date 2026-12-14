import { requirePageRole } from '@/lib/routeGuards';
import ResultsView from '@/components/views/ResultsView';

export const dynamic = 'force-dynamic';

export default async function OfficerResultsPage({ searchParams }: { searchParams: Promise<{ election_id?: string }> }) {
  const user = await requirePageRole('election_officer');
  const sp = await searchParams;
  return <ResultsView user={user} initialElectionId={Number(sp.election_id || 0)} />;
}
