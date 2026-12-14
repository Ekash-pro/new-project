import { requirePageRole } from '@/lib/routeGuards';
import AdminCandidatesClient from '@/components/views/AdminCandidatesClient';

export const dynamic = 'force-dynamic';

export default async function AdminCandidatesPage() {
  const user = await requirePageRole('admin');
  return <AdminCandidatesClient user={user} />;
}
