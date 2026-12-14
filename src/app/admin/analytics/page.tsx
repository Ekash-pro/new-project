import { requirePageRole } from '@/lib/routeGuards';
import AdminAnalyticsClient from '@/components/views/AdminAnalyticsClient';

export const dynamic = 'force-dynamic';

export default async function AdminAnalyticsPage() {
  const user = await requirePageRole('admin');
  return <AdminAnalyticsClient user={user} />;
}
