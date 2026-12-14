import { requirePageRole } from '@/lib/routeGuards';
import CreateElectionClient from '@/components/views/CreateElectionClient';

export const dynamic = 'force-dynamic';

export default async function CreateElectionPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const user = await requirePageRole('admin');
  const sp = await searchParams;
  return <CreateElectionClient user={user} editId={Number(sp.edit || 0)} />;
}
