<?php
/**
 * VoteChain Core Helper Functions & Election Lifecycle Helpers
 */

declare(strict_types=1);

function e(?string $value): string
{
    return htmlspecialchars((string)($value ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function url(string $path = ''): string
{
    $clean = ltrim($path, '/');
    if ($clean === '') {
        return BASE_URL === '' ? '/' : BASE_URL . '/';
    }
    return (BASE_URL === '' ? '' : BASE_URL) . '/' . $clean;
}

function redirect(string $path): never
{
    $target = str_starts_with($path, 'http://') || str_starts_with($path, 'https://') || str_starts_with($path, '/')
        ? $path
        : url($path);
    header('Location: ' . $target);
    exit;
}

function set_flash(string $type, string $message): void
{
    $_SESSION['vc_flash'] = [
        'type' => $type,
        'message' => $message,
    ];
}

function get_flash(): ?array
{
    if (!isset($_SESSION['vc_flash'])) {
        return null;
    }
    $flash = $_SESSION['vc_flash'];
    unset($_SESSION['vc_flash']);
    return $flash;
}

function json_response(array $payload, int $statusCode = 200): never
{
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_success(array $data = [], string $message = 'OK', int $statusCode = 200): never
{
    json_response([
        'success' => true,
        'message' => $message,
        'data' => $data,
    ], $statusCode);
}

function json_error(string $message, int $statusCode = 400, array $errors = []): never
{
    json_response([
        'success' => false,
        'message' => $message,
        'errors' => $errors,
    ], $statusCode);
}

function read_json_input(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return $_POST;
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : $_POST;
}

function client_ip(): string
{
    return substr((string)($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1'), 0, 45);
}

function get_setting(PDO $pdo, string $key, string $default = ''): string
{
    static $cache = [];
    if (array_key_exists($key, $cache)) {
        return $cache[$key];
    }

    try {
        $stmt = $pdo->prepare('SELECT setting_value FROM system_settings WHERE setting_key = ? LIMIT 1');
        $stmt->execute([$key]);
        $val = $stmt->fetchColumn();
        $cache[$key] = ($val !== false && $val !== null) ? (string)$val : $default;
        return $cache[$key];
    } catch (Throwable $e) {
        return $default;
    }
}

function get_all_settings(PDO $pdo): array
{
    $rows = $pdo->query('SELECT category, setting_key, setting_value, value_type, description FROM system_settings ORDER BY category, id')->fetchAll();
    $grouped = [];
    foreach ($rows as $row) {
        $grouped[$row['category']][] = $row;
    }
    return $grouped;
}

function set_setting(PDO $pdo, string $key, string $value, ?int $userId = null): void
{
    $stmt = $pdo->prepare('UPDATE system_settings SET setting_value = ?, updated_by = ? WHERE setting_key = ?');
    $stmt->execute([$value, $userId, $key]);
}

function generate_code(string $prefix, int $length = 6): string
{
    $hex = strtoupper(bin2hex(random_bytes(max(2, (int)ceil($length / 2)))));
    return $prefix . '-' . substr($hex, 0, $length);
}

function format_datetime(?string $dt, string $format = 'M j, Y g:i A'): string
{
    if (!$dt) {
        return '—';
    }
    try {
        return (new DateTimeImmutable($dt))->format($format);
    } catch (Throwable $e) {
        return $dt;
    }
}

function status_badge_class(string $status): string
{
    return match (strtolower($status)) {
        'active', 'approved', 'verified', 'eligible', 'completed', 'success', 'published' => 'badge-success',
        'scheduled', 'pending', 'pending_review', 'info' => 'badge-info',
        'paused', 'warning', 'unverified' => 'badge-warning',
        'rejected', 'suspended', 'ineligible', 'failure', 'withdrawn', 'danger' => 'badge-danger',
        default => 'badge-neutral',
    };
}

/**
 * Synchronize time-driven election lifecycle states on the server.
 * - scheduled -> active when NOW() >= start_at AND NOW() < end_at
 * - active -> completed when NOW() >= end_at (and auto-publishes results if policy = after_close)
 * - scheduled_release results publish when results_release_at <= NOW()
 */
function sync_election_statuses(PDO $pdo): void
{
    static $synced = false;
    if ($synced) {
        return;
    }
    $synced = true;

    try {
        // Activate scheduled elections that have reached start_at
        $pdo->exec("
            UPDATE elections
            SET status = 'active'
            WHERE status = 'scheduled'
              AND start_at <= NOW()
              AND end_at > NOW()
        ");

        // Complete active elections that have passed end_at
        $closingStmt = $pdo->query("
            SELECT id, result_policy
            FROM elections
            WHERE status = 'active'
              AND end_at <= NOW()
        ");
        $toClose = $closingStmt->fetchAll();

        foreach ($toClose as $el) {
            $upd = $pdo->prepare("UPDATE elections SET status = 'completed' WHERE id = ?");
            $upd->execute([$el['id']]);
            if ($el['result_policy'] === 'after_close') {
                finalize_and_publish_results($pdo, (int)$el['id']);
            }
        }

        // Scheduled release elections that are completed & due for release
        $relStmt = $pdo->query("
            SELECT id
            FROM elections
            WHERE status = 'completed'
              AND results_published = 0
              AND result_policy = 'scheduled_release'
              AND results_release_at IS NOT NULL
              AND results_release_at <= NOW()
        ");
        foreach ($relStmt->fetchAll() as $rel) {
            finalize_and_publish_results($pdo, (int)$rel['id']);
        }
    } catch (Throwable $e) {
        error_log('[VoteChain Lifecycle Sync] ' . $e->getMessage());
    }
}

/**
 * Tally anonymous ballot_selections and snapshot into election_results.
 */
function finalize_and_publish_results(PDO $pdo, int $electionId): bool
{
    $elStmt = $pdo->prepare('SELECT id, results_locked, results_published FROM elections WHERE id = ? LIMIT 1');
    $elStmt->execute([$electionId]);
    $election = $elStmt->fetch();
    if (!$election || (int)$election['results_locked'] === 1) {
        return false;
    }

    $pdo->beginTransaction();
    try {
        $totalBallotsStmt = $pdo->prepare('SELECT COUNT(*) FROM ballots WHERE election_id = ? AND is_valid = 1');
        $totalBallotsStmt->execute([$electionId]);
        $totalBallots = (int)$totalBallotsStmt->fetchColumn();

        $tallyStmt = $pdo->prepare("
            SELECT ec.candidate_id,
                   COUNT(bs.id) AS vote_count
            FROM election_candidates ec
            LEFT JOIN ballot_selections bs
              ON bs.election_id = ec.election_id
             AND bs.candidate_id = ec.candidate_id
            LEFT JOIN ballots b
              ON b.id = bs.ballot_id AND b.is_valid = 1
            WHERE ec.election_id = ? AND ec.status = 'active'
            GROUP BY ec.candidate_id
            ORDER BY vote_count DESC, ec.ballot_order ASC
        ");
        $tallyStmt->execute([$electionId]);
        $rows = $tallyStmt->fetchAll();

        $del = $pdo->prepare('DELETE FROM election_results WHERE election_id = ?');
        $del->execute([$electionId]);

        $totalVotesCast = array_sum(array_map(fn($r) => (int)$r['vote_count'], $rows));
        $denom = max(1, $totalBallots > 0 ? $totalVotesCast : 1);
        $topVotes = !empty($rows) ? (int)$rows[0]['vote_count'] : 0;

        $ins = $pdo->prepare("
            INSERT INTO election_results
                (election_id, candidate_id, vote_count, vote_percentage, rank_order, is_winner, published_at)
            VALUES (?, ?, ?, ?, ?, ?, NOW())
        ");

        $rank = 1;
        foreach ($rows as $row) {
            $votes = (int)$row['vote_count'];
            $pct = $totalVotesCast > 0 ? round(($votes / $denom) * 100, 2) : 0.00;
            $isWinner = ($topVotes > 0 && $votes === $topVotes) ? 1 : 0;
            $ins->execute([$electionId, (int)$row['candidate_id'], $votes, $pct, $rank, $isWinner]);
            $rank++;
        }

        $pub = $pdo->prepare("
            UPDATE elections
            SET results_published = 1,
                results_published_at = COALESCE(results_published_at, NOW()),
                results_locked = 1
            WHERE id = ?
        ");
        $pub->execute([$electionId]);

        $pdo->commit();
        return true;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('[VoteChain Publish Results] ' . $e->getMessage());
        return false;
    }
}

/**
 * Safe image upload handler (MIME inspection + random filename + size guard).
 */
function handle_image_upload(array $file, string $subDir): array
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        return ['ok' => false, 'path' => null, 'error' => null];
    }

    if ($file['error'] !== UPLOAD_ERR_OK) {
        return ['ok' => false, 'path' => null, 'error' => 'File upload failed with code ' . $file['error']];
    }

    if (($file['size'] ?? 0) > UPLOAD_MAX_BYTES) {
        return ['ok' => false, 'path' => null, 'error' => 'Image exceeds maximum allowed size of 2 MB.'];
    }

    $tmp = $file['tmp_name'] ?? '';
    if (!is_uploaded_file($tmp) && !is_file($tmp)) {
        return ['ok' => false, 'path' => null, 'error' => 'Invalid upload source.'];
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($tmp);
    $extMap = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];
    if (!isset($extMap[$mime])) {
        return ['ok' => false, 'path' => null, 'error' => 'Only JPG, PNG, and WEBP images are allowed.'];
    }

    $safeDir = preg_replace('/[^a-zA-Z0-9_-]/', '', $subDir);
    $targetDir = VOTECHAIN_ROOT . '/uploads/' . $safeDir;
    if (!is_dir($targetDir)) {
        mkdir($targetDir, 0755, true);
    }

    $filename = bin2hex(random_bytes(16)) . '.' . $extMap[$mime];
    $destPath = $targetDir . '/' . $filename;

    $moved = is_uploaded_file($tmp) ? move_uploaded_file($tmp, $destPath) : copy($tmp, $destPath);
    if (!$moved) {
        return ['ok' => false, 'path' => null, 'error' => 'Could not save uploaded image.'];
    }

    return [
        'ok' => true,
        'path' => 'uploads/' . $safeDir . '/' . $filename,
        'error' => null,
    ];
}
