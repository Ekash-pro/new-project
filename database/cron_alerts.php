<?php
/**
 * VoteChain Scheduled Cron Alert Processor
 * Usage: php database/cron_alerts.php
 */
declare(strict_types=1);

if (php_sapi_name() !== 'cli') {
    http_response_code(403);
    exit('CLI execution only.');
}

require_once dirname(__DIR__) . '/includes/bootstrap.php';

$dispatched = run_automated_alerts($pdo);
echo '[' . date('c') . '] Sync complete. Alerts dispatched: '
    . (empty($dispatched) ? 'none' : implode(', ', $dispatched)) . PHP_EOL;
