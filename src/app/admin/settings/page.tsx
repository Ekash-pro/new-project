import { requirePageRole } from '@/lib/routeGuards';
import { AdminSettingsClient } from '@/components/views/AdminSettingsClient';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const user = await requirePageRole('admin');
  return <AdminSettingsClient user={user} />;
}
