import { requirePageRole } from '@/lib/routeGuards';
import ProfileView from '@/components/views/ProfileView';

export const dynamic = 'force-dynamic';

export default async function VoterProfilePage() {
  const user = await requirePageRole('voter');
  return <ProfileView user={user} />;
}
