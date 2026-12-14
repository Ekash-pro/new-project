import { requirePageRole } from '@/lib/routeGuards';
import ResultsView from '@/components/views/ResultsView';

export const dynamic = 'force-dynamic';

export default async function CandidateResultsPage({ searchParams }: { searchParams: Promise<{ election_id?: string }> }) {
  const user = await requirePageRole('candidate');
  const sp = await searchParams;
  return <ResultsView user={user} initialElectionId={Number(sp.election_id || 0)} />;
}
