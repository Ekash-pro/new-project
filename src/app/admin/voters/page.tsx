import { requirePageRole } from '@/lib/routeGuards';
import AdminVotersClient from '@/components/views/AdminVotersClient';

export const dynamic = 'force-dynamic';

export default async function AdminVotersPage() {
  const user = await requirePageRole('admin');
  return <AdminVotersClient user={user} />;
}
