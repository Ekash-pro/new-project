<?php
/**
 * VoteChain Analytics & Results CSV Export API
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/bootstrap.php';

$user = require_role($pdo, ['admin', 'election_officer'], false);
$scope = (string)($_GET['scope'] ?? 'analytics');
$electionId = (int)($_GET['election_id'] ?? 0);
$departmentId = (int)($_GET['department_id'] ?? 0);
$statusFilter = trim((string)($_GET['status'] ?? ''));

log_audit($pdo, (int)$user['id'], 'REPORT_EXPORTED', $scope, (string)$electionId, "Exported CSV report ($scope)", 'success');

header('Content-Type: text/csv; charset=utf-8');
header('Content-Disposition: attachment; filename="votechain_' . $scope . '_' . date('Ymd_His') . '.csv"');
$out = fopen('php://output', 'w');

if ($scope === 'results' && $electionId > 0) {
    $elStmt = $pdo->prepare('SELECT * FROM elections WHERE id = ? AND results_published = 1 LIMIT 1');
    $elStmt->execute([$electionId]);
    $el = $elStmt->fetch();
    if (!$el) {
        fputcsv($out, ['Error', 'Results are not published or election not found']);
        fclose($out);
        exit;
    }
    fputcsv($out, ['Election Code', 'Election Title', 'Rank', 'Candidate Code', 'Candidate Name', 'Votes', 'Percentage', 'Winner']);
    $rows = $pdo->prepare("
        SELECT er.*, cp.candidate_code, cp.full_name
        FROM election_results er
        INNER JOIN candidate_profiles cp ON cp.id = er.candidate_id
        WHERE er.election_id = ?
        ORDER BY er.rank_order ASC
    ");
    $rows->execute([$electionId]);
    foreach ($rows->fetchAll() as $r) {
        fputcsv($out, [
            $el['election_code'],
            $el['title'],
            $r['rank_order'],
            $r['candidate_code'],
            $r['full_name'],
            $r['vote_count'],
            $r['vote_percentage'] . '%',
            $r['is_winner'] ? 'Yes' : 'No',
        ]);
    }
    fclose($out);
    exit;
}

// Default: Analytics summary across elections
fputcsv($out, ['Election Code', 'Title', 'Category', 'Status', 'Start', 'End', 'Eligible Voters', 'Participants', 'Turnout %']);
$sql = "
    SELECT e.*,
           (SELECT COUNT(*) FROM election_voter_eligibility eve WHERE eve.election_id = e.id AND eve.is_eligible = 1) AS eligible_count,
           (SELECT COUNT(*) FROM voter_participation vp WHERE vp.election_id = e.id) AS participated_count
    FROM elections e
    WHERE 1=1
";
$params = [];
if ($electionId > 0) {
    $sql .= ' AND e.id = ?';
    $params[] = $electionId;
}
if ($departmentId > 0) {
    $sql .= ' AND (e.eligible_department_id = ? OR e.eligible_department_id IS NULL)';
    $params[] = $departmentId;
}
if ($statusFilter !== '') {
    $sql .= ' AND e.status = ?';
    $params[] = $statusFilter;
}
$sql .= ' ORDER BY e.start_at DESC';

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
foreach ($stmt->fetchAll() as $row) {
    $elig = (int)$row['eligible_count'];
    $part = (int)$row['participated_count'];
    $pct = $elig > 0 ? round(($part / $elig) * 100, 2) : 0.0;
    fputcsv($out, [
        $row['election_code'],
        $row['title'],
        $row['category'],
        $row['status'],
        $row['start_at'],
        $row['end_at'],
        $elig,
        $part,
        $pct . '%',
    ]);
}
fclose($out);
exit;
