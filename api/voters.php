<?php
/**
 * VoteChain Voters API (Template download, verification, eligibility toggles)
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['template'])) {
    require_role($pdo, ['admin', 'election_officer'], false);
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="votechain_voter_template.csv"');
    $out = fopen('php://output', 'w');
    fputcsv($out, ['voter_id', 'full_name', 'email', 'department_code', 'class_group', 'password']);
    fputcsv($out, ['VOT-2001', 'Jordan Rivera', 'jordan.rivera@votechain.edu', 'CS', 'CS-2026-A', 'Voter@1234']);
    fclose($out);
    exit;
}

$user = require_role($pdo, ['admin', 'election_officer'], true);
$input = read_json_input();
require_csrf($input['csrf_token'] ?? null, true);

$action = (string)($input['action'] ?? '');
$targetUserId = (int)($input['user_id'] ?? 0);

if ($targetUserId <= 0) {
    json_error('Invalid voter user ID.', 400);
}

$uid = (int)$user['id'];

switch ($action) {
    case 'verify_and_activate':
        $pdo->beginTransaction();
        $pdo->prepare("UPDATE users SET account_status = 'active', verification_status = 'verified' WHERE id = ?")->execute([$targetUserId]);
        $pdo->prepare("UPDATE voter_profiles SET eligibility_status = 'eligible', verified_by = ?, verified_at = NOW() WHERE user_id = ?")->execute([$uid, $targetUserId]);
        $pdo->commit();
        log_audit($pdo, $uid, 'VOTER_APPROVED', 'user', (string)$targetUserId, 'Voter verified and activated', 'success');
        create_notification($pdo, $targetUserId, 'voter_approved', 'Voter Account Verified', 'Your VoteChain voter account has been verified and activated.', 'success');
        json_success([], 'Voter verified and activated.');

    case 'toggle_eligibility':
        $current = $pdo->prepare('SELECT eligibility_status FROM voter_profiles WHERE user_id = ? LIMIT 1');
        $current->execute([$targetUserId]);
        $status = $current->fetchColumn();
        $next = ($status === 'eligible') ? 'ineligible' : 'eligible';
        $acctNext = ($next === 'eligible') ? 'active' : 'inactive';
        $pdo->prepare('UPDATE voter_profiles SET eligibility_status = ? WHERE user_id = ?')->execute([$next, $targetUserId]);
        $pdo->prepare('UPDATE users SET account_status = ? WHERE id = ?')->execute([$acctNext, $targetUserId]);
        log_audit($pdo, $uid, 'VOTER_ELIGIBILITY_UPDATED', 'user', (string)$targetUserId, "Changed eligibility to $next", 'success');
        json_success(['eligibility_status' => $next], 'Voter eligibility set to ' . $next . '.');

    case 'assign_to_election':
        $electionId = (int)($input['election_id'] ?? 0);
        if ($electionId <= 0) {
            json_error('Select a valid election.', 400);
        }
        $ins = $pdo->prepare("
            INSERT INTO election_voter_eligibility (election_id, user_id, is_eligible, assigned_by)
            VALUES (?, ?, 1, ?)
            ON DUPLICATE KEY UPDATE is_eligible = 1, assigned_by = VALUES(assigned_by)
        ");
        $ins->execute([$electionId, $targetUserId, $uid]);
        log_audit($pdo, $uid, 'VOTER_ASSIGNED_ELECTION', 'election', (string)$electionId, "Assigned voter #$targetUserId", 'success');
        json_success([], 'Voter assigned to election.');

    default:
        json_error('Unsupported voter action.', 400);
}
