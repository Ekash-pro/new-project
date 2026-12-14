<?php
/**
 * VoteChain Real-Time Election Monitoring Polling Endpoint
 * Respects officer assignments and hides live candidate counts unless explicitly permitted.
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/bootstrap.php';

$user = require_role($pdo, ['admin', 'election_officer'], true);
$electionId = (int)($_GET['election_id'] ?? 0);

if ($electionId <= 0) {
    json_error('election_id is required.', 400);
}

if ($user['role_slug'] === 'election_officer' && !officer_assigned_to_election($pdo, (int)$user['id'], $electionId)) {
    json_error('You are not assigned to monitor this election.', 403);
}

$stmt = $pdo->prepare('SELECT * FROM elections WHERE id = ? LIMIT 1');
$stmt->execute([$electionId]);
$el = $stmt->fetch();
if (!$el) {
    json_error('Election not found.', 404);
}

$eligible = (int)$pdo->query("SELECT COUNT(*) FROM election_voter_eligibility WHERE election_id = $electionId AND is_eligible = 1")->fetchColumn();
$participated = (int)$pdo->query("SELECT COUNT(*) FROM voter_participation WHERE election_id = $electionId")->fetchColumn();
$turnoutPct = $eligible > 0 ? round(($participated / $eligible) * 100, 1) : 0.0;

$secondsRemaining = max(0, strtotime($el['end_at']) - time());
$trendStmt = $pdo->prepare("
    SELECT DATE_FORMAT(participated_at, '%Y-%m-%d %H:00') AS hour_bucket,
           COUNT(*) AS votes
    FROM voter_participation
    WHERE election_id = ?
    GROUP BY hour_bucket
    ORDER BY hour_bucket ASC
    LIMIT 24
");
$trendStmt->execute([$electionId]);
$trend = $trendStmt->fetchAll();

$lowTurnout = ($el['status'] === 'active' && $eligible > 0 && $turnoutPct < (float)$el['low_turnout_threshold']);

$liveCounts = null;
if ((int)$el['allow_live_counts'] === 1 && $user['role_slug'] === 'admin') {
    $cStmt = $pdo->prepare("
        SELECT cp.full_name, COUNT(bs.id) AS votes
        FROM election_candidates ec
        INNER JOIN candidate_profiles cp ON cp.id = ec.candidate_id
        LEFT JOIN ballot_selections bs ON bs.election_id = ec.election_id AND bs.candidate_id = ec.candidate_id
        WHERE ec.election_id = ?
        GROUP BY cp.id, cp.full_name
        ORDER BY votes DESC
    ");
    $cStmt->execute([$electionId]);
    $liveCounts = $cStmt->fetchAll();
}

json_success([
    'election' => [
        'id' => (int)$el['id'],
        'code' => $el['election_code'],
        'title' => $el['title'],
        'status' => $el['status'],
        'start_at' => format_datetime($el['start_at']),
        'end_at' => format_datetime($el['end_at']),
        'seconds_remaining' => $secondsRemaining,
        'low_turnout_threshold' => (float)$el['low_turnout_threshold'],
    ],
    'metrics' => [
        'eligible' => $eligible,
        'participated' => $participated,
        'pending' => max(0, $eligible - $participated),
        'turnout_pct' => $turnoutPct,
        'low_turnout_warning' => $lowTurnout,
    ],
    'trend' => $trend,
    'live_counts' => $liveCounts,
    'server_time' => date('Y-m-d H:i:s'),
]);
