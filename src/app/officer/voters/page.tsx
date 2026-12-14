import { requirePageRole } from '@/lib/routeGuards';
import OfficerVotersClient from '@/components/views/OfficerVotersClient';

export const dynamic = 'force-dynamic';

export default async function OfficerVotersPage() {
  const user = await requirePageRole('election_officer');
  return <OfficerVotersClient user={user} />;
}
