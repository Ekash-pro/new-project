import { redirect } from 'next/navigation';
import { getCurrentUser, roleHomeUrl } from '@/lib/auth';
import LoginPortal from '@/components/LoginPortal';

export const dynamic = 'force-dynamic';

export default async function CandidateLoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(roleHomeUrl(user.role_slug));

  return (
    <LoginPortal
      config={{
        role: 'candidate',
        key: 'candidate',
        title: 'Candidate Portal Login',
        subtitle: 'Sign in to update your candidate biography, manifesto, and view election announcements.',
        portalBadge: 'Candidate Portal',
        showcaseBadge: 'Nominee Workspace',
        showcaseTitle: 'Present Your Manifesto to Voters',
        showcaseDesc: 'Keep your candidate profile accurate, track assigned elections, and review certified official results upon publication.',
        identifierPlaceholder: 'e.g. candidate1@votechain.edu or CAN-2001',
        accentGradient: 'linear-gradient(155deg, #101828 0%, #312E81 55%, #0284C7 100%)',
      }}
    />
  );
}
