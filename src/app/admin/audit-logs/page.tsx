import { requirePageRole } from '@/lib/routeGuards';
import { AdminAuditLogsClient } from '@/components/views/AdminAuditLogsClient';

export const dynamic = 'force-dynamic';

export default async function AdminAuditLogsPage() {
  const user = await requirePageRole('admin');
  return <AdminAuditLogsClient user={user} />;
}
