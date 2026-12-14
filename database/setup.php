<?php
/**
 * VoteChain Database Setup & Verification Script
 * Run via CLI: php database/setup.php
 */

declare(strict_types=1);

require_once dirname(__DIR__) . '/config/app.php';

$isCli = (php_sapi_name() === 'cli');

if (!$isCli && APP_ENV !== 'local') {
    http_response_code(403);
    exit('Setup endpoint is restricted to CLI or local development.');
}

$host = vc_env('DB_HOST', '127.0.0.1');
$port = vc_env('DB_PORT', '3306');
$dbName = vc_env('DB_NAME', 'votechain');
$user = vc_env('DB_USER', 'root');
$pass = vc_env('DB_PASS', '');

$sqlFile = __DIR__ . '/database.sql';
if (!is_file($sqlFile)) {
    exit("Missing database.sql file.\n");
}

try {
    $pdo = new PDO(
        sprintf('mysql:host=%s;port=%s;charset=utf8mb4', $host, $port),
        $user,
        $pass,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::MYSQL_ATTR_MULTI_STATEMENTS => true,
        ]
    );

    $sql = file_get_contents($sqlFile);
    if ($sql === false) {
        throw new RuntimeException('Unable to read database.sql');
    }

    // Replace default db name if custom DB_NAME is configured
    if ($dbName !== 'votechain' && preg_match('/^[a-zA-Z0-9_]+$/', $dbName)) {
        $sql = str_replace('`votechain`', "`$dbName`", $sql);
    }

    $pdo->exec($sql);

    // Verify core tables
    $pdo->exec("USE `$dbName`");
    $tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);

    $msg = sprintf(
        "VoteChain database '%s' initialized successfully (%d tables verified).\n",
        $dbName,
        count($tables)
    );

    if ($isCli) {
        echo $msg;
    } else {
        header('Content-Type: text/plain; charset=utf-8');
        echo $msg;
    }
} catch (Throwable $e) {
    $err = 'Database setup failed: ' . $e->getMessage() . "\n";
    if ($isCli) {
        fwrite(STDERR, $err);
        exit(1);
    }
    http_response_code(500);
    echo $err;
}
