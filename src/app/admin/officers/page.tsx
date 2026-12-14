import { requirePageRole } from '@/lib/routeGuards';
import AdminOfficersClient from '@/components/views/AdminOfficersClient';

export const dynamic = 'force-dynamic';

export default async function AdminOfficersPage() {
  const user = await requirePageRole('admin');
  return <AdminOfficersClient user={user} />;
}
