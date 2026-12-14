<?php
/**
 * VoteChain Automated Integration & Security Test Suite
 * Run via CLI: php tests/run_tests.php
 */

declare(strict_types=1);

if (php_sapi_name() !== 'cli') {
    http_response_code(403);
    exit('Run tests from CLI.');
}

require_once dirname(__DIR__) . '/includes/bootstrap.php';

$passed = 0;
$failed = 0;

function vc_assert(bool $condition, string $label): void
{
    global $passed, $failed;
    if ($condition) {
        $passed++;
        echo "[PASS] $label\n";
    } else {
        $failed++;
        echo "[FAIL] $label\n";
    }
}

echo "=== VoteChain Automated Test Suite ===\n\n";

// 1. Database Schema Verification
$tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
$requiredTables = [
    'users', 'roles', 'departments', 'voter_profiles', 'candidate_profiles',
    'elections', 'election_candidates', 'election_voter_eligibility',
    'voter_participation', 'ballots', 'ballot_selections', 'notifications',
    'audit_logs', 'election_results', 'system_settings', 'password_reset_tokens',
];
foreach ($requiredTables as $tbl) {
    vc_assert(in_array($tbl, $tables, true), "Table '$tbl' exists");
}

// 2. Ballot Privacy Schema Guarantee (ballots & ballot_selections must have ZERO user_id/voter_id)
$ballotCols = $pdo->query('SHOW COLUMNS FROM ballots')->fetchAll(PDO::FETCH_COLUMN);
$selCols = $pdo->query('SHOW COLUMNS FROM ballot_selections')->fetchAll(PDO::FETCH_COLUMN);
vc_assert(!in_array('user_id', $ballotCols, true) && !in_array('voter_id', $ballotCols, true), 'ballots table contains no voter/user identifier');
vc_assert(!in_array('user_id', $selCols, true) && !in_array('voter_id', $selCols, true), 'ballot_selections table contains no voter/user identifier');

// 3. Authentication & Invalid Login Rejection
$_SERVER['REMOTE_ADDR'] = '127.0.0.1';
$badLogin = attempt_login($pdo, 'admin@votechain.edu', 'WrongPassword!');
vc_assert($badLogin['ok'] === false, 'Invalid password rejected');

$goodAdmin = attempt_login($pdo, 'admin@votechain.edu', 'Admin@1234');
vc_assert($goodAdmin['ok'] === true && $goodAdmin['user']['role_slug'] === 'admin', 'Admin login succeeds with role admin');

$goodOfficer = attempt_login($pdo, 'officer@votechain.edu', 'Officer@1234');
vc_assert($goodOfficer['ok'] === true && $goodOfficer['user']['role_slug'] === 'election_officer', 'Election Officer login succeeds');

$goodVoter = attempt_login($pdo, 'voter1@votechain.edu', 'Voter@1234');
vc_assert($goodVoter['ok'] === true && $goodVoter['user']['role_slug'] === 'voter', 'Voter login succeeds');

$goodCand = attempt_login($pdo, 'candidate1@votechain.edu', 'Candidate@1234');
vc_assert($goodCand['ok'] === true && $goodCand['user']['role_slug'] === 'candidate', 'Candidate login succeeds');

// 4. XSS Escaping & SQL Injection Safety
$xssInput = '<script>alert("xss")</script>';
vc_assert(e($xssInput) === '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;', 'XSS escaping helper neutralizes script tags');

$sqliTest = attempt_login($pdo, "' OR '1'='1", "' OR '1'='1");
vc_assert($sqliTest['ok'] === false, 'SQL injection login payload safely rejected by prepared statements');

// 5. Transactional Voting, Duplicate Ballot Prevention & Privacy Audit Check
$testCode = 'ELC-TEST-' . bin2hex(random_bytes(3));
$pdo->prepare("
    INSERT INTO elections (election_code, title, category, max_selections, start_at, end_at, status, result_policy, created_by)
    VALUES (?, 'Automated Test Election', 'QA', 1, DATE_SUB(NOW(), INTERVAL 1 HOUR), DATE_ADD(NOW(), INTERVAL 2 HOUR), 'active', 'after_close', 1)
")->execute([$testCode]);
$testEid = (int)$pdo->lastInsertId();

$pdo->prepare("INSERT INTO election_candidates (election_id, candidate_id, ballot_order) VALUES (?, 1, 1), (?, 2, 2)")
    ->execute([$testEid, $testEid]);
$pdo->prepare("INSERT INTO election_voter_eligibility (election_id, user_id, is_eligible, assigned_by) VALUES (?, 3, 1, 1)")
    ->execute([$testEid]);

// Simulate atomic ballot cast for user 3
$pdo->beginTransaction();
$receipt = 'VC-TEST-' . bin2hex(random_bytes(4));
$pdo->prepare('INSERT INTO voter_participation (election_id, user_id, receipt_code) VALUES (?, 3, ?)')->execute([$testEid, $receipt]);
$token = bin2hex(random_bytes(32));
$pdo->prepare('INSERT INTO ballots (election_id, ballot_token, is_valid) VALUES (?, ?, 1)')->execute([$testEid, $token]);
$bId = (int)$pdo->lastInsertId();
$pdo->prepare('INSERT INTO ballot_selections (ballot_id, election_id, candidate_id) VALUES (?, ?, 1)')->execute([$bId, $testEid]);
$pdo->commit();

// Attempt duplicate participation (must throw Integrity constraint violation 23000)
$dupBlocked = false;
try {
    $pdo->prepare('INSERT INTO voter_participation (election_id, user_id, receipt_code) VALUES (?, 3, ?)')->execute([$testEid, 'DUP-RCPT']);
} catch (PDOException $ex) {
    $dupBlocked = ((string)$ex->getCode() === '23000');
}
vc_assert($dupBlocked, 'Duplicate ballot submission blocked by UNIQUE(election_id, user_id) constraint');

// 6. Close Election & Verify Exact Results Tally + Locking
$pdo->prepare("UPDATE elections SET status = 'completed' WHERE id = ?")->execute([$testEid]);
$pubOk = finalize_and_publish_results($pdo, $testEid);
vc_assert($pubOk === true, 'Results publication succeeds for completed test election');

$secondPub = finalize_and_publish_results($pdo, $testEid);
vc_assert($secondPub === false, 'Locked results prevent unauthorized re-tallying/modification');

$resRow = $pdo->query("SELECT candidate_id, vote_count, is_winner FROM election_results WHERE election_id = $testEid AND candidate_id = 1")->fetch();
vc_assert((int)$resRow['vote_count'] === 1 && (int)$resRow['is_winner'] === 1, 'Published tally accurately counts votes and marks winner');

// 7. Automated Alert Deduplication
$alerts1 = run_automated_alerts($pdo);
$alerts2 = run_automated_alerts($pdo);
vc_assert(empty($alerts2), 'Automated alert engine deduplicates repeat runs without spam');

// Cleanup test election & login attempt throttle logs from test run
$pdo->prepare('DELETE FROM elections WHERE id = ?')->execute([$testEid]);
$pdo->exec("DELETE FROM login_attempts WHERE identifier IN ('admin@votechain.edu', \"' or '1'='1\")");

echo "\n=== Test Summary: $passed passed, $failed failed ===\n";
exit($failed > 0 ? 1 : 0);
