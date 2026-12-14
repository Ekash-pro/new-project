<?php
/**
 * VoteChain Candidates API
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/bootstrap.php';

$user = require_role($pdo, ['admin', 'election_officer'], true);
$input = read_json_input();
require_csrf($input['csrf_token'] ?? null, true);

$action = (string)($input['action'] ?? '');
$candidateId = (int)($input['candidate_id'] ?? 0);
$uid = (int)$user['id'];

if ($candidateId <= 0) {
    json_error('Invalid candidate ID.', 400);
}

switch ($action) {
    case 'approve':
        if ($user['role_slug'] !== 'admin') {
            json_error('Only administrators may approve candidates.', 403);
        }
        $pdo->prepare("UPDATE candidate_profiles SET approval_status = 'approved', approved_by = ?, approved_at = NOW() WHERE id = ?")->execute([$uid, $candidateId]);
        log_audit($pdo, $uid, 'CANDIDATE_APPROVED', 'candidate', (string)$candidateId, 'Candidate approved', 'success');
        $cUser = $pdo->prepare('SELECT user_id, full_name FROM candidate_profiles WHERE id = ?');
        $cUser->execute([$candidateId]);
        $row = $cUser->fetch();
        if ($row && !empty($row['user_id'])) {
            create_notification($pdo, (int)$row['user_id'], 'candidate_approved', 'Candidate Profile Approved', 'Your candidate nomination has been approved by administration.', 'success');
        }
        json_success([], 'Candidate approved.');

    case 'reject':
        if ($user['role_slug'] !== 'admin') {
            json_error('Only administrators may reject candidates.', 403);
        }
        $pdo->prepare("UPDATE candidate_profiles SET approval_status = 'rejected' WHERE id = ?")->execute([$candidateId]);
        log_audit($pdo, $uid, 'CANDIDATE_REJECTED', 'candidate', (string)$candidateId, 'Candidate rejected', 'warning');
        json_success([], 'Candidate rejected.');

    case 'remove_from_election':
        if ($user['role_slug'] !== 'admin') {
            json_error('Only administrators may remove candidates from elections.', 403);
        }
        $electionId = (int)($input['election_id'] ?? 0);
        $elStmt = $pdo->prepare('SELECT status FROM elections WHERE id = ? LIMIT 1');
        $elStmt->execute([$electionId]);
        $status = $elStmt->fetchColumn();
        if (!in_array($status, ['draft', 'scheduled'], true)) {
            json_error('Cannot remove candidates after voting has started.', 422);
        }
        $pdo->prepare('DELETE FROM election_candidates WHERE election_id = ? AND candidate_id = ?')->execute([$electionId, $candidateId]);
        log_audit($pdo, $uid, 'CANDIDATE_REMOVED', 'election', (string)$electionId, "Removed candidate #$candidateId before opening", 'warning');
        json_success([], 'Candidate removed from election.');

    default:
        json_error('Unsupported candidate action.', 400);
}
