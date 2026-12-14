import { redirect } from 'next/navigation';
import { getCurrentUser, roleHomeUrl } from '@/lib/auth';
import LoginPortal from '@/components/LoginPortal';

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(roleHomeUrl(user.role_slug));

  return (
    <LoginPortal
      config={{
        role: 'admin',
        key: 'admin',
        title: 'Administrator Login',
        subtitle: 'Authorized institutional governance & election oversight access.',
        portalBadge: 'Admin Portal',
        showcaseBadge: 'Administrative Control Plane',
        showcaseTitle: 'Election Governance & Audit Oversight',
        showcaseDesc: 'Create and schedule elections, verify voter rosters, approve candidates, monitor live turnout, and publish audited results.',
        identifierPlaceholder: 'e.g. admin@votechain.edu or ADM-0001',
        accentGradient: 'linear-gradient(155deg, #0F172A 0%, #1E293B 55%, #4338CA 100%)',
      }}
    />
  );
}
