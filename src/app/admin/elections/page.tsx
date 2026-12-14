import { requirePageRole } from '@/lib/routeGuards';
import AdminElectionsClient from '@/components/views/AdminElectionsClient';

export const dynamic = 'force-dynamic';

export default async function AdminElectionsPage() {
  const user = await requirePageRole('admin');
  return <AdminElectionsClient user={user} />;
}
