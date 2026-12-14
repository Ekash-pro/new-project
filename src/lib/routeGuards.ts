import { redirect } from 'next/navigation';
import { getCurrentUser, roleLoginUrl, RoleSlug, SessionUser } from './auth';
import { jsonError, logAudit } from './security';
import { syncElectionStatuses } from './lifecycle';
import { dbQuery } from './db';
import { RowDataPacket } from 'mysql2/promise';

export async function requirePageRole(allowed: RoleSlug | RoleSlug[]): Promise<SessionUser> {
  await syncElectionStatuses();
  const roles = Array.isArray(allowed) ? allowed : [allowed];
  const user = await getCurrentUser();
  if (!user) {
    redirect(roles.length === 1 ? roleLoginUrl(roles[0]) : '/login');
  }
  if (!roles.includes(user.role_slug)) {
    redirect('/403');
  }
  return user;
}

export async function requireApiRole(
  allowed?: RoleSlug | RoleSlug[]
): Promise<{ user: SessionUser } | { error: ReturnType<typeof jsonError> }> {
  await syncElectionStatuses();
  const user = await getCurrentUser();
  if (!user) {
    return { error: jsonError('Authentication required.', 401) };
  }
  if (allowed) {
    const roles = Array.isArray(allowed) ? allowed : [allowed];
    if (!roles.includes(user.role_slug)) {
      await logAudit({
        userId: user.id,
        actionType: 'UNAUTHORIZED_API_ACCESS',
        entityType: 'api',
        details: `Role ${user.role_slug} blocked from restricted endpoint`,
        status: 'warning',
      });
      return { error: jsonError('Forbidden: insufficient permissions.', 403) };
    }
  }
  return { user };
}

export async function isOfficerAssigned(officerUserId: number, electionId: number): Promise<boolean> {
  const rows = await dbQuery<RowDataPacket[]>(
    'SELECT 1 FROM election_officers WHERE election_id = ? AND officer_user_id = ? LIMIT 1',
    [electionId, officerUserId]
  );
  return rows.length > 0;
}

export async function isVoterEligible(userId: number, electionId: number): Promise<boolean> {
  const rows = await dbQuery<RowDataPacket[]>(
    `SELECT 1
     FROM election_voter_eligibility eve
     INNER JOIN users u ON u.id = eve.user_id
     LEFT JOIN voter_profiles vp ON vp.user_id = u.id
     WHERE eve.election_id = ?
       AND eve.user_id = ?
       AND eve.is_eligible = 1
       AND u.account_status = 'active'
       AND u.verification_status = 'verified'
       AND (vp.id IS NULL OR vp.eligibility_status = 'eligible')
     LIMIT 1`,
    [electionId, userId]
  );
  return rows.length > 0;
}
