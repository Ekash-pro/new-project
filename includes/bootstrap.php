<?php
/**
 * VoteChain Unified Application Bootstrap
 */

declare(strict_types=1);

require_once dirname(__DIR__) . '/config/app.php';
require_once dirname(__DIR__) . '/config/database.php';
require_once __DIR__ . '/functions.php';
require_once __DIR__ . '/csrf.php';
require_once __DIR__ . '/audit.php';
require_once __DIR__ . '/notifications.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/permissions.php';
require_once __DIR__ . '/biometric.php';

try {
    $pdo = Database::getConnection();
    start_secure_session($pdo);
    sync_election_statuses($pdo);
} catch (Throwable $e) {
    error_log('[VoteChain Bootstrap Error] ' . $e->getMessage());
    if (str_contains($_SERVER['REQUEST_URI'] ?? '', '/api/')) {
        json_error('Service temporarily unavailable. Please verify database connectivity.', 500);
    }
    http_response_code(500);
    $errorPage = VOTECHAIN_ROOT . '/errors/500.php';
    if (is_file($errorPage)) {
        include $errorPage;
    } else {
        echo 'Internal Server Error';
    }
    exit;
}
