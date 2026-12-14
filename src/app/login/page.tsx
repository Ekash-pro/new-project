import { redirect } from 'next/navigation';
import { getCurrentUser, roleHomeUrl } from '@/lib/auth';
import LoginPortal from '@/components/LoginPortal';

export const dynamic = 'force-dynamic';

export default async function UnifiedLoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(roleHomeUrl(user.role_slug));

  return (
    <LoginPortal
      config={{
        role: null,
        key: 'all',
        title: 'Sign In to VoteChain',
        subtitle: 'Access your Voter, Candidate, Election Officer, or Administrator workspace.',
        portalBadge: 'Unified Portal',
        showcaseBadge: 'Institutional Governance Portal',
        showcaseTitle: 'Secure, Role-Aware Election Access',
        showcaseDesc: 'Sign in with your institutional email or Voter/Staff ID, or choose a dedicated portal tab for Voter, Candidate, Admin, or Officer access.',
        identifierPlaceholder: 'e.g. voter1@votechain.edu or ADM-0001',
      }}
    />
  );
}
