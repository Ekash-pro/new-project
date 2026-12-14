<?php
/**
 * VoteChain Notification & Automated Alert Engine
 */

declare(strict_types=1);

function create_notification(
    PDO $pdo,
    int $userId,
    string $type,
    string $title,
    string $message,
    string $severity = 'info',
    ?int $electionId = null
): void {
    $stmt = $pdo->prepare("
        INSERT INTO notifications (user_id, election_id, type, title, message, severity)
        VALUES (?, ?, ?, ?, ?, ?)
    ");
    $stmt->execute([
        $userId,
        $electionId,
        substr($type, 0, 50),
        mb_substr($title, 0, 160),
        $message,
        in_array($severity, ['info', 'success', 'warning', 'danger'], true) ? $severity : 'info',
    ]);
}

function notify_role_users(
    PDO $pdo,
    array $roleSlugs,
    string $type,
    string $title,
    string $message,
    string $severity = 'info',
    ?int $electionId = null
): int {
    $placeholders = implode(',', array_fill(0, count($roleSlugs), '?'));
    $stmt = $pdo->prepare("
        SELECT u.id
        FROM users u
        INNER JOIN roles r ON r.id = u.role_id
        WHERE r.slug IN ($placeholders)
          AND u.account_status = 'active'
    ");
    $stmt->execute($roleSlugs);
    $users = $stmt->fetchAll(PDO::FETCH_COLUMN);

    foreach ($users as $uid) {
        create_notification($pdo, (int)$uid, $type, $title, $message, $severity, $electionId);
    }
    return count($users);
}

function notify_eligible_voters(
    PDO $pdo,
    int $electionId,
    string $type,
    string $title,
    string $message,
    string $severity = 'info'
): int {
    $stmt = $pdo->prepare("
        SELECT eve.user_id
        FROM election_voter_eligibility eve
        INNER JOIN users u ON u.id = eve.user_id
        WHERE eve.election_id = ?
          AND eve.is_eligible = 1
          AND u.account_status = 'active'
    ");
    $stmt->execute([$electionId]);
    $voters = $stmt->fetchAll(PDO::FETCH_COLUMN);

    foreach ($voters as $uid) {
        create_notification($pdo, (int)$uid, $type, $title, $message, $severity, $electionId);
    }
    return count($voters);
}

/**
 * Evaluate automated alert rules with alert_history deduplication.
 * Safe to invoke from cron_alerts.php or lightweight admin triggers.
 */
function run_automated_alerts(PDO $pdo): array
{
    $rules = [];
    foreach ($pdo->query('SELECT * FROM notification_rules')->fetchAll() as $r) {
        $rules[$r['rule_key']] = $r;
    }

    $dispatched = [];

    $claimAlert = function (int $electionId, string $ruleKey) use ($pdo): bool {
        try {
            $ins = $pdo->prepare('INSERT INTO alert_history (election_id, rule_key) VALUES (?, ?)');
            $ins->execute([$electionId, $ruleKey]);
            return true;
        } catch (Throwable $e) {
            return false; // Already dispatched
        }
    };

    // 1. Active elections: started, ending soon, low turnout
    $activeElections = $pdo->query("SELECT * FROM elections WHERE status = 'active'")->fetchAll();
    foreach ($activeElections as $el) {
        $eid = (int)$el['id'];

        if (!empty($rules['election_started']['is_enabled']) && $claimAlert($eid, 'election_started')) {
            $count = notify_eligible_voters(
                $pdo,
                $eid,
                'election_started',
                'Election Now Open: ' . $el['title'],
                'Voting is now open until ' . format_datetime($el['end_at']) . '. Cast your ballot securely.',
                'info'
            );
            $dispatched[] = "election_started:$eid($count)";
        }

        $hoursLeft = (strtotime($el['end_at']) - time()) / 3600;
        $endingHours = (int)($rules['election_ending_soon']['threshold_value'] ?? 24);
        if (!empty($rules['election_ending_soon']['is_enabled']) && $hoursLeft > 0 && $hoursLeft <= $endingHours) {
            if ($claimAlert($eid, 'election_ending_soon')) {
                $stmt = $pdo->prepare("
                    SELECT eve.user_id
                    FROM election_voter_eligibility eve
                    INNER JOIN users u ON u.id = eve.user_id
                    LEFT JOIN voter_participation vp ON vp.election_id = eve.election_id AND vp.user_id = eve.user_id
                    WHERE eve.election_id = ? AND eve.is_eligible = 1 AND u.account_status = 'active' AND vp.id IS NULL
                ");
                $stmt->execute([$eid]);
                $pendingVoters = $stmt->fetchAll(PDO::FETCH_COLUMN);
                foreach ($pendingVoters as $uid) {
                    create_notification(
                        $pdo,
                        (int)$uid,
                        'election_ending_soon',
                        'Reminder: Election Closing Soon',
                        $el['title'] . ' closes on ' . format_datetime($el['end_at']) . '. Please submit your vote before the deadline.',
                        'warning',
                        $eid
                    );
                }
                $dispatched[] = "election_ending_soon:$eid(" . count($pendingVoters) . ')';
            }
        }

        // Low turnout check
        if (!empty($rules['low_turnout']['is_enabled'])) {
            $eligCount = (int)$pdo->query("SELECT COUNT(*) FROM election_voter_eligibility WHERE election_id = $eid AND is_eligible = 1")->fetchColumn();
            $partCount = (int)$pdo->query("SELECT COUNT(*) FROM voter_participation WHERE election_id = $eid")->fetchColumn();
            $turnout = $eligCount > 0 ? ($partCount / $eligCount) * 100 : 0.0;
            $threshold = (float)($el['low_turnout_threshold'] ?: ($rules['low_turnout']['threshold_value'] ?? 30));

            if ($eligCount > 0 && $turnout < $threshold && $claimAlert($eid, 'low_turnout')) {
                $count = notify_role_users(
                    $pdo,
                    ['admin', 'election_officer'],
                    'low_turnout',
                    'Low Turnout Alert: ' . $el['election_code'],
                    sprintf('Turnout for "%s" is %.1f%% (%d of %d eligible), below the %.1f%% threshold.', $el['title'], $turnout, $partCount, $eligCount, $threshold),
                    'warning',
                    $eid
                );
                $dispatched[] = "low_turnout:$eid($count)";
            }
        }
    }

    // 2. Completed elections & published results
    $completed = $pdo->query("SELECT * FROM elections WHERE status = 'completed'")->fetchAll();
    foreach ($completed as $el) {
        $eid = (int)$el['id'];
        if (!empty($rules['election_completed']['is_enabled']) && $claimAlert($eid, 'election_completed')) {
            $count = notify_role_users(
                $pdo,
                ['admin', 'election_officer'],
                'election_completed',
                'Election Completed: ' . $el['title'],
                'Voting window has closed for ' . $el['election_code'] . '.',
                'info',
                $eid
            );
            $dispatched[] = "election_completed:$eid($count)";
        }

        if ((int)$el['results_published'] === 1 && !empty($rules['results_published']['is_enabled']) && $claimAlert($eid, 'results_published')) {
            $count = notify_eligible_voters(
                $pdo,
                $eid,
                'results_published',
                'Official Results Published: ' . $el['title'],
                'Verified election results are now available to view in your Results Dashboard.',
                'success'
            );
            $dispatched[] = "results_published:$eid($count)";
        }
    }

    return $dispatched;
}
