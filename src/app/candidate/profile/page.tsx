import { requirePageRole } from '@/lib/routeGuards';
import ProfileView from '@/components/views/ProfileView';

export const dynamic = 'force-dynamic';

export default async function CandidateProfilePage() {
  const user = await requirePageRole('candidate');
  return <ProfileView user={user} />;
}
