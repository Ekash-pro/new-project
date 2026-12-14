import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { dbExecute, dbQuery } from '@/lib/db';
import { requireApiRole } from '@/lib/routeGuards';
import { generateCode, getClientIp, jsonError, jsonSuccess, logAudit, verifySameOrigin } from '@/lib/security';
import { createNotification } from '@/lib/lifecycle';

export async function GET() {
  const auth = await requireApiRole(['admin', 'election_officer']);
  if ('error' in auth) return auth.error;

  const candidates = await dbQuery<RowDataPacket[]>(`
    SELECT cp.*, d.name AS dept_name,
           GROUP_CONCAT(DISTINCT e.election_code SEPARATOR ', ') AS assigned_elections
    FROM candidate_profiles cp
    LEFT JOIN departments d ON d.id = cp.department_id
    LEFT JOIN election_candidates ec ON ec.candidate_id = cp.id
    LEFT JOIN elections e ON e.id = ec.election_id
    GROUP BY cp.id
    ORDER BY cp.created_at DESC
  `);
  const departments = await dbQuery<RowDataPacket[]>('SELECT id, name FROM departments WHERE is_active = 1 ORDER BY name');
  const draftElections = await dbQuery<RowDataPacket[]>("SELECT id, election_code, title FROM elections WHERE status IN ('draft','scheduled') ORDER BY start_at DESC");

  return jsonSuccess({ candidates, departments, draftElections });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) return jsonError('Invalid origin.', 403);
  const auth = await requireApiRole(['admin', 'election_officer']);
  if ('error' in auth) return auth.error;

  const { user } = auth;
  if (user.role_slug !== 'admin') return jsonError('Only administrators may modify candidates.', 403);
  const ip = getClientIp(req);

  const contentType = req.headers.get('content-type') || '';
  if (contentType.includes('multipart/form-data')) {
    const form = await req.formData();
    const candidateId = Number(form.get('candidate_id') || 0);
    const fullName = String(form.get('full_name') || '').trim();
    const positionTitle = String(form.get('position_title') || '').trim();
    const deptId = form.get('department_id') ? Number(form.get('department_id')) : null;
    const classGroup = String(form.get('class_group') || '').trim() || null;
    const shortBio = String(form.get('short_bio') || '').trim();
    const manifesto = String(form.get('manifesto') || '').trim();
    const electionId = Number(form.get('election_id') || 0);

    if (!fullName || !positionTitle) return jsonError('Candidate name and position are required.', 422);

    let photoPath: string | null = null;
    const file = form.get('photo');
    if (file && file instanceof File && file.size > 0) {
      if (file.size > 2 * 1024 * 1024) return jsonError('Image exceeds 2 MB limit.', 422);
      const extMap: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
      const ext = extMap[file.type];
      if (!ext) return jsonError('Only JPG, PNG, and WEBP images are allowed.', 422);

      const dir = path.join(process.cwd(), 'public', 'uploads', 'candidates');
      await fs.mkdir(dir, { recursive: true });
      const filename = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
      const buf = Buffer.from(await file.arrayBuffer());
      await fs.writeFile(path.join(dir, filename), buf);
      photoPath = `/uploads/candidates/${filename}`;
    }

    if (candidateId > 0) {
      let sql = 'UPDATE candidate_profiles SET full_name=?, department_id=?, class_group=?, position_title=?, short_bio=?, manifesto=?';
      const params: unknown[] = [fullName, deptId, classGroup, positionTitle, shortBio, manifesto];
      if (photoPath) {
        sql += ', photo_path=?';
        params.push(photoPath);
      }
      sql += ' WHERE id=?';
      params.push(candidateId);
      await dbExecute(sql, params);
      await logAudit({ userId: user.id, actionType: 'CANDIDATE_UPDATED', entityType: 'candidate', entityId: String(candidateId), details: `Updated ${fullName}`, ipAddress: ip });
      return jsonSuccess({}, 'Candidate profile updated.');
    } else {
      const code = generateCode('CAN', 6);
      const res = await dbExecute(
        `INSERT INTO candidate_profiles (candidate_code, full_name, department_id, class_group, position_title, photo_path, short_bio, manifesto, approval_status, approved_by, approved_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, NOW())`,
        [code, fullName, deptId, classGroup, positionTitle, photoPath, shortBio, manifesto, user.id]
      );
      const newCid = Number(res.insertId);
      if (electionId > 0) {
        await dbExecute('INSERT IGNORE INTO election_candidates (election_id, candidate_id, ballot_order) VALUES (?, ?, 99)', [electionId, newCid]);
      }
      await logAudit({ userId: user.id, actionType: 'CANDIDATE_CREATED', entityType: 'candidate', entityId: String(newCid), details: `Created ${fullName}`, ipAddress: ip });
      return jsonSuccess({ id: newCid }, `Candidate ${fullName} added and approved.`);
    }
  }

  const body = await req.json().catch(() => null);
  const action = String(body?.action || '');
  const candidateId = Number(body?.candidate_id || 0);
  if (candidateId <= 0) return jsonError('Invalid candidate ID.', 400);

  if (action === 'approve') {
    await dbExecute("UPDATE candidate_profiles SET approval_status = 'approved', approved_by = ?, approved_at = NOW() WHERE id = ?", [user.id, candidateId]);
    await logAudit({ userId: user.id, actionType: 'CANDIDATE_APPROVED', entityType: 'candidate', entityId: String(candidateId), details: 'Candidate approved', ipAddress: ip });
    const rows = await dbQuery<RowDataPacket[]>('SELECT user_id FROM candidate_profiles WHERE id = ? LIMIT 1', [candidateId]);
    if (rows[0]?.user_id) {
      await createNotification({
        userId: Number(rows[0].user_id),
        type: 'candidate_approved',
        title: 'Candidate Profile Approved',
        message: 'Your candidate nomination has been approved by administration.',
        severity: 'success',
      });
    }
    return jsonSuccess({}, 'Candidate approved.');
  }

  if (action === 'reject') {
    await dbExecute("UPDATE candidate_profiles SET approval_status = 'rejected' WHERE id = ?", [candidateId]);
    await logAudit({ userId: user.id, actionType: 'CANDIDATE_REJECTED', entityType: 'candidate', entityId: String(candidateId), details: 'Candidate rejected', ipAddress: ip, status: 'warning' });
    return jsonSuccess({}, 'Candidate rejected.');
  }

  return jsonError('Unsupported candidate action.', 400);
}
