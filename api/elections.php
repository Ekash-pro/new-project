<?php
/**
 * VoteChain Elections API
 * Handles lifecycle transitions, duplication, and detail queries.
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $user = require_role($pdo, ['admin', 'election_officer'], true);
    $id = (int)($_GET['id'] ?? 0);
    if ($id > 0) {
        if ($user['role_slug'] === 'election_officer' && !officer_assigned_to_election($pdo, (int)$user['id'], $id)) {
            json_error('Not assigned to this election.', 403);
        }
        $stmt = $pdo->prepare('SELECT * FROM elections WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $el = $stmt->fetch();
        if (!$el) {
            json_error('Election not found.', 404);
        }
        json_success(['election' => $el]);
    }
    json_success(['elections' => $pdo->query('SELECT * FROM elections ORDER BY created_at DESC')->fetchAll()]);
}

$user = require_role($pdo, ['admin', 'election_officer'], true);
$input = read_json_input();
require_csrf($input['csrf_token'] ?? null, true);

$action = (string)($input['action'] ?? '');
$electionId = (int)($input['election_id'] ?? 0);

if ($electionId <= 0) {
    json_error('Invalid election ID.', 400);
}

$stmt = $pdo->prepare('SELECT * FROM elections WHERE id = ? LIMIT 1');
$stmt->execute([$electionId]);
$election = $stmt->fetch();
if (!$election) {
    json_error('Election not found.', 404);
}

// Officers may only pause/resume if explicitly granted permission on that election
if ($user['role_slug'] === 'election_officer') {
    $permStmt = $pdo->prepare('SELECT * FROM election_officers WHERE election_id = ? AND officer_user_id = ? LIMIT 1');
    $permStmt->execute([$electionId, (int)$user['id']]);
    $assign = $permStmt->fetch();
    if (!$assign || !in_array($action, ['pause', 'resume'], true) || (int)$assign['can_pause_election'] !== 1) {
        json_error('You are not authorized to perform this lifecycle action.', 403);
    }
}

$uid = (int)$user['id'];

switch ($action) {
    case 'publish':
    case 'schedule':
        $candCount = (int)$pdo->query("SELECT COUNT(*) FROM election_candidates WHERE election_id = $electionId AND status = 'active'")->fetchColumn();
        if ($candCount < 1) {
            json_error('Add at least one approved candidate before publishing or scheduling an election.', 422);
        }
        $now = time();
        $startTs = strtotime($election['start_at']);
        $endTs = strtotime($election['end_at']);
        if ($endTs <= $startTs) {
            json_error('End date/time must be after start date/time.', 422);
        }
        $newStatus = ($startTs <= $now && $endTs > $now) ? 'active' : ($startTs > $now ? 'scheduled' : 'completed');
        $pdo->prepare('UPDATE elections SET status = ? WHERE id = ?')->execute([$newStatus, $electionId]);
        log_audit($pdo, $uid, 'ELECTION_PUBLISHED', 'election', (string)$electionId, "Election transitioned to $newStatus", 'success');
        if ($newStatus === 'active') {
            notify_eligible_voters($pdo, $electionId, 'election_started', 'Election Open: ' . $election['title'], 'Voting is now open.', 'info');
        } else {
            notify_eligible_voters($pdo, $electionId, 'election_scheduled', 'Upcoming Election Scheduled', $election['title'] . ' opens on ' . format_datetime($election['start_at']), 'info');
        }
        json_success(['status' => $newStatus], 'Election updated to ' . $newStatus . '.');

    case 'pause':
        if ($election['status'] !== 'active') {
            json_error('Only active elections can be paused.', 422);
        }
        $pdo->prepare("UPDATE elections SET status = 'paused' WHERE id = ?")->execute([$electionId]);
        log_audit($pdo, $uid, 'ELECTION_PAUSED', 'election', (string)$electionId, 'Election paused by authorized user', 'warning');
        json_success(['status' => 'paused'], 'Election paused.');

    case 'resume':
        if ($election['status'] !== 'paused') {
            json_error('Only paused elections can be resumed.', 422);
        }
        if (strtotime($election['end_at']) <= time()) {
            json_error('Election end time has already passed; close it instead.', 422);
        }
        $pdo->prepare("UPDATE elections SET status = 'active' WHERE id = ?")->execute([$electionId]);
        log_audit($pdo, $uid, 'ELECTION_RESUMED', 'election', (string)$electionId, 'Election resumed to active', 'success');
        json_success(['status' => 'active'], 'Election resumed.');

    case 'close':
        if (!in_array($election['status'], ['active', 'paused', 'scheduled'], true)) {
            json_error('Election is already closed or archived.', 422);
        }
        $pdo->prepare("UPDATE elections SET status = 'completed' WHERE id = ?")->execute([$electionId]);
        log_audit($pdo, $uid, 'ELECTION_CLOSED', 'election', (string)$electionId, 'Election manually closed', 'success');
        if ($election['result_policy'] === 'after_close') {
            finalize_and_publish_results($pdo, $electionId);
        }
        json_success(['status' => 'completed'], 'Election closed.');

    case 'publish_results':
        if ($election['status'] !== 'completed') {
            json_error('Close the election before publishing official results.', 422);
        }
        if ((int)$election['results_locked'] === 1) {
            json_error('Results are already finalized and locked.', 422);
        }
        $ok = finalize_and_publish_results($pdo, $electionId);
        if (!$ok) {
            json_error('Failed to compute and publish results.', 500);
        }
        log_audit($pdo, $uid, 'RESULTS_PUBLISHED', 'election', (string)$electionId, 'Official election results tallied and locked', 'success');
        notify_eligible_voters($pdo, $electionId, 'results_published', 'Results Published: ' . $election['title'], 'Official election results are now available.', 'success');
        json_success(['results_published' => 1], 'Official results published and locked.');

    case 'archive':
        $pdo->prepare("UPDATE elections SET status = 'archived' WHERE id = ?")->execute([$electionId]);
        log_audit($pdo, $uid, 'ELECTION_ARCHIVED', 'election', (string)$electionId, 'Election archived', 'success');
        json_success(['status' => 'archived'], 'Election archived.');

    case 'duplicate':
        $newCode = generate_code('ELC', 6);
        $pdo->beginTransaction();
        try {
            $ins = $pdo->prepare("
                INSERT INTO elections (
                    election_code, title, description, category, instructions,
                    eligible_group, eligible_department_id, eligible_class_group,
                    max_selections, start_at, end_at, status, result_policy,
                    allow_live_counts, low_turnout_threshold, created_by
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 8 DAY), 'draft', ?, ?, ?, ?)
            ");
            $ins->execute([
                $newCode,
                $election['title'] . ' (Copy)',
                $election['description'],
                $election['category'],
                $election['instructions'],
                $election['eligible_group'],
                $election['eligible_department_id'],
                $election['eligible_class_group'],
                $election['max_selections'],
                $election['result_policy'],
                $election['allow_live_counts'],
                $election['low_turnout_threshold'],
                $uid,
            ]);
            $newId = (int)$pdo->lastInsertId();

            // Copy candidate list
            $cands = $pdo->prepare('SELECT candidate_id, ballot_order, position_label FROM election_candidates WHERE election_id = ?');
            $cands->execute([$electionId]);
            $insCand = $pdo->prepare('INSERT INTO election_candidates (election_id, candidate_id, ballot_order, position_label) VALUES (?, ?, ?, ?)');
            foreach ($cands->fetchAll() as $c) {
                $insCand->execute([$newId, $c['candidate_id'], $c['ballot_order'], $c['position_label']]);
            }

            // Copy eligibility
            $eligs = $pdo->prepare('SELECT user_id, is_eligible FROM election_voter_eligibility WHERE election_id = ?');
            $eligs->execute([$electionId]);
            $insElig = $pdo->prepare('INSERT INTO election_voter_eligibility (election_id, user_id, is_eligible, assigned_by) VALUES (?, ?, ?, ?)');
            foreach ($eligs->fetchAll() as $v) {
                $insElig->execute([$newId, $v['user_id'], $v['is_eligible'], $uid]);
            }

            $pdo->commit();
            log_audit($pdo, $uid, 'ELECTION_DUPLICATED', 'election', (string)$newId, "Duplicated from election #$electionId", 'success');
            json_success(['new_election_id' => $newId], 'Election configuration duplicated as draft.');
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            json_error('Could not duplicate election.', 500);
        }

    default:
        json_error('Unsupported election action.', 400);
}
