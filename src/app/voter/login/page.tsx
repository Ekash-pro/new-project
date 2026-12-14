import { redirect } from 'next/navigation';
import { getCurrentUser, roleHomeUrl } from '@/lib/auth';
import LoginPortal from '@/components/LoginPortal';

export const dynamic = 'force-dynamic';

export default async function VoterLoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(roleHomeUrl(user.role_slug));

  return (
    <LoginPortal
      config={{
        role: 'voter',
        key: 'voter',
        title: 'User / Voter Login',
        subtitle: 'Sign in to view eligible elections, cast your ballot, and inspect published results.',
        portalBadge: 'Voter Portal',
        showcaseBadge: 'Verified Voter Booth',
        showcaseTitle: 'Private, Verifiable Ballot Casting',
        showcaseDesc: 'Your identity is verified solely for eligibility. Submitted ballots are stored anonymously with zero link to your Voter ID.',
        identifierPlaceholder: 'e.g. voter1@votechain.edu or VOT-1001',
        accentGradient: 'linear-gradient(155deg, #101828 0%, #1D4ED8 60%, #4F46E5 100%)',
      }}
    />
  );
}
