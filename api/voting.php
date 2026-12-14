<?php
/**
 * VoteChain Privacy-Preserving Transactional Ballot Submission API
 *
 * Security & Privacy Guarantees:
 * 1. Authenticates voter role and validates CSRF token.
 * 2. Executes inside a single InnoDB database transaction with row-level locking.
 * 3. Verifies election is 'active' and current DB NOW() is within [start_at, end_at].
 * 4. Verifies voter eligibility and enforces UNIQUE(election_id, user_id) in voter_participation.
 * 5. Validates every selected candidate_id belongs to this election and respects max_selections.
 * 6. Writes participation receipt (linked to user_id) and anonymous ballot (NO user_id) atomically.
 * 7. Audit log records ONLY the participation event, NEVER the candidate selection(s).
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/bootstrap.php';

$user = require_role($pdo, ['voter'], true);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Method not allowed.', 405);
}

$input = read_json_input();
require_csrf($input['csrf_token'] ?? null, true);

$electionId = (int)($input['election_id'] ?? 0);
$rawSelections = $input['candidate_ids'] ?? [];
$confirmed = !empty($input['confirmed']);

if ($electionId <= 0) {
    json_error('Invalid election selected.', 400);
}
if (!$confirmed) {
    json_error('Please explicitly confirm your ballot before submitting.', 422);
}
if (!is_array($rawSelections) || count($rawSelections) === 0) {
    json_error('Please select at least one candidate.', 422);
}

$candidateIds = array_values(array_unique(array_map('intval', $rawSelections)));
$candidateIds = array_filter($candidateIds, fn($id) => $id > 0);
if (count($candidateIds) === 0) {
    json_error('Invalid candidate selection.', 422);
}

$voterId = (int)$user['id'];

try {
    $pdo->beginTransaction();

    // 1. Lock election row and validate server time window
    $elStmt = $pdo->prepare('SELECT id, title, status, start_at, end_at, max_selections FROM elections WHERE id = ? LIMIT 1 FOR UPDATE');
    $elStmt->execute([$electionId]);
    $election = $elStmt->fetch();

    if (!$election) {
        $pdo->rollBack();
        json_error('Election not found.', 404);
    }

    $nowRow = $pdo->query('SELECT NOW() AS db_now')->fetch();
    $dbNow = strtotime($nowRow['db_now']);

    if ($election['status'] !== 'active') {
        $pdo->rollBack();
        json_error('This election is not currently accepting ballots (status: ' . $election['status'] . ').', 409);
    }
    if ($dbNow < strtotime($election['start_at']) || $dbNow > strtotime($election['end_at'])) {
        $pdo->rollBack();
        json_error('Voting is outside the official election schedule window.', 409);
    }

    // 2. Lock eligibility row and verify eligibility
    $eligStmt = $pdo->prepare("
        SELECT eve.id
        FROM election_voter_eligibility eve
        INNER JOIN users u ON u.id = eve.user_id
        LEFT JOIN voter_profiles vp ON vp.user_id = u.id
        WHERE eve.election_id = ?
          AND eve.user_id = ?
          AND eve.is_eligible = 1
          AND u.account_status = 'active'
          AND u.verification_status = 'verified'
          AND (vp.id IS NULL OR vp.eligibility_status = 'eligible')
        LIMIT 1
        FOR UPDATE
    ");
    $eligStmt->execute([$electionId, $voterId]);
    if (!$eligStmt->fetch()) {
        $pdo->rollBack();
        json_error('You are not eligible to vote in this election.', 403);
    }

    // 3. Enforce unique participation (guards concurrent double submissions)
    $partCheck = $pdo->prepare('SELECT id FROM voter_participation WHERE election_id = ? AND user_id = ? LIMIT 1 FOR UPDATE');
    $partCheck->execute([$electionId, $voterId]);
    if ($partCheck->fetch()) {
        $pdo->rollBack();
        json_error('You have already cast your ballot for this election.', 409);
    }

    // 4. Enforce max_selections and validate all candidate IDs belong to this election
    $maxSel = max(1, (int)$election['max_selections']);
    if (count($candidateIds) > $maxSel) {
        $pdo->rollBack();
        json_error("You may select at most {$maxSel} candidate(s) for this election.", 422);
    }

    $placeholders = implode(',', array_fill(0, count($candidateIds), '?'));
    $candStmt = $pdo->prepare("
        SELECT ec.candidate_id
        FROM election_candidates ec
        INNER JOIN candidate_profiles cp ON cp.id = ec.candidate_id
        WHERE ec.election_id = ?
          AND ec.status = 'active'
          AND cp.approval_status = 'approved'
          AND ec.candidate_id IN ($placeholders)
    ");
    $candStmt->execute(array_merge([$electionId], $candidateIds));
    $validIds = $candStmt->fetchAll(PDO::FETCH_COLUMN);

    if (count($validIds) !== count($candidateIds)) {
        $pdo->rollBack();
        json_error('One or more selected candidates are not valid for this election.', 422);
    }

    // 5. Record participation receipt (NO candidate choices stored here)
    $receiptCode = 'VC-RCPT-' . strtoupper(bin2hex(random_bytes(4))) . '-' . strtoupper(bin2hex(random_bytes(2)));
    $ipHash = hash('sha256', client_ip() . '|' . date('Y-m-d'));
    $vpIns = $pdo->prepare('INSERT INTO voter_participation (election_id, user_id, receipt_code, ip_hash) VALUES (?, ?, ?, ?)');
    $vpIns->execute([$electionId, $voterId, $receiptCode, $ipHash]);

    // 6. Record anonymous ballot & selections (NO user_id or receipt_code link)
    $ballotToken = bin2hex(random_bytes(32));
    $bIns = $pdo->prepare('INSERT INTO ballots (election_id, ballot_token, is_valid) VALUES (?, ?, 1)');
    $bIns->execute([$electionId, $ballotToken]);
    $ballotId = (int)$pdo->lastInsertId();

    $bsIns = $pdo->prepare('INSERT INTO ballot_selections (ballot_id, election_id, candidate_id) VALUES (?, ?, ?)');
    foreach ($candidateIds as $cid) {
        $bsIns->execute([$ballotId, $electionId, $cid]);
    }

    $pdo->commit();

    // 7. Audit participation only (zero ballot selection info)
    log_audit($pdo, $voterId, 'BALLOT_CAST', 'election', (string)$electionId, 'Voter cast verified anonymous ballot', 'success');

    json_success([
        'receipt_code' => $receiptCode,
        'election_id' => $electionId,
        'redirect_url' => url('voter/confirmation.php?election_id=' . $electionId),
    ], 'Your ballot has been securely cast.');
} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ((string)$e->getCode() === '23000') {
        json_error('Duplicate ballot prevented: you have already participated in this election.', 409);
    }
    error_log('[VoteChain Voting Error] ' . $e->getMessage());
    json_error('A database error occurred while recording your ballot.', 500);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('[VoteChain Voting Error] ' . $e->getMessage());
    json_error('Unable to submit ballot.', 500);
}
