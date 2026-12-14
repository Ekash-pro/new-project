import { redirect } from 'next/navigation';
import { getCurrentUser, roleHomeUrl } from '@/lib/auth';
import LoginPortal from '@/components/LoginPortal';

export const dynamic = 'force-dynamic';

export default async function OfficerLoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(roleHomeUrl(user.role_slug));

  return (
    <LoginPortal
      config={{
        role: 'election_officer',
        key: 'officer',
        title: 'Election Officer Login',
        subtitle: 'Sign in to supervise assigned elections, verify voter eligibility, and monitor turnout.',
        portalBadge: 'Officer Portal',
        showcaseBadge: 'Election Commission Desk',
        showcaseTitle: 'Real-Time Election Supervision',
        showcaseDesc: 'Verify voter eligibility rosters and monitor live participation rates across assigned institutional elections.',
        identifierPlaceholder: 'e.g. officer@votechain.edu or OFF-0001',
        accentGradient: 'linear-gradient(155deg, #0F172A 0%, #0F766E 65%, #1D4ED8 100%)',
      }}
    />
  );
}
