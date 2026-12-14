import { requirePageRole } from '@/lib/routeGuards';
import VoterBallotClient from '@/components/views/VoterBallotClient';

export const dynamic = 'force-dynamic';

export default async function VoterBallotPage({ searchParams }: { searchParams: Promise<{ election_id?: string }> }) {
  const user = await requirePageRole('voter');
  const sp = await searchParams;
  return <VoterBallotClient user={user} electionId={Number(sp.election_id || 0)} />;
}
