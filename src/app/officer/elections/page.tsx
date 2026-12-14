import { requirePageRole } from '@/lib/routeGuards';
import { OfficerElectionsClient } from '@/components/views/OfficerElectionsClient';

export const dynamic = 'force-dynamic';

export default async function OfficerElectionsPage() {
  const user = await requirePageRole('election_officer');
  return <OfficerElectionsClient user={user} />;
}
