import { requirePageRole } from '@/lib/routeGuards';
import ProfileView from '@/components/views/ProfileView';

export const dynamic = 'force-dynamic';

export default async function AdminProfilePage() {
  const user = await requirePageRole('admin');
  return <ProfileView user={user} />;
}
