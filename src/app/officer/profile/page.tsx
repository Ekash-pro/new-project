import { requirePageRole } from '@/lib/routeGuards';
import ProfileView from '@/components/views/ProfileView';

export const dynamic = 'force-dynamic';

export default async function OfficerProfilePage() {
  const user = await requirePageRole('election_officer');
  return <ProfileView user={user} />;
}
