import { requirePageRole } from '@/lib/routeGuards';
import { VoterElectionsClient } from '@/components/views/VoterElectionsClient';

export const dynamic = 'force-dynamic';

export default async function VoterElectionsPage() {
  const user = await requirePageRole('voter');
  return <VoterElectionsClient user={user} />;
}
