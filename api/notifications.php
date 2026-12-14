<?php
/**
 * VoteChain Notifications API
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/bootstrap.php';

$user = require_auth($pdo, true);
$uid = (int)$user['id'];

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $type = trim((string)($_GET['type'] ?? ''));
    $sql = 'SELECT * FROM notifications WHERE user_id = ?';
    $params = [$uid];
    if ($type !== '') {
        $sql .= ' AND type = ?';
        $params[] = $type;
    }
    $sql .= ' ORDER BY created_at DESC LIMIT 100';
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $unread = (int)$pdo->prepare('SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0')->execute([$uid]) ?: 0;
    $uStmt = $pdo->prepare('SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0');
    $uStmt->execute([$uid]);

    json_success([
        'notifications' => $stmt->fetchAll(),
        'unread_count' => (int)$uStmt->fetchColumn(),
    ]);
}

$input = read_json_input();
require_csrf($input['csrf_token'] ?? null, true);

$action = (string)($input['action'] ?? '');
if ($action === 'mark_read') {
    $nid = (int)($input['notification_id'] ?? 0);
    $pdo->prepare('UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ? AND user_id = ?')->execute([$nid, $uid]);
    json_success([], 'Notification marked as read.');
}

if ($action === 'mark_all_read') {
    $pdo->prepare('UPDATE notifications SET is_read = 1, read_at = NOW() WHERE user_id = ? AND is_read = 0')->execute([$uid]);
    json_success([], 'All notifications marked as read.');
}

json_error('Unsupported notification action.', 400);
