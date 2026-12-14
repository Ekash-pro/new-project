import { requirePageRole } from '@/lib/routeGuards';
import AdminDashboardClient from '@/components/views/AdminDashboardClient';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const user = await requirePageRole('admin');
  return <AdminDashboardClient user={user} />;
}
