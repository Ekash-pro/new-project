<?php
/**
 * VoteChain PDO Database Connection Manager
 */

declare(strict_types=1);

require_once __DIR__ . '/app.php';

class Database
{
    private static ?PDO $instance = null;

    public static function getConnection(): PDO
    {
        if (self::$instance !== null) {
            return self::$instance;
        }

        $host = vc_env('DB_HOST', '127.0.0.1');
        $port = vc_env('DB_PORT', '3306');
        $name = vc_env('DB_NAME', 'votechain');
        $user = vc_env('DB_USER', 'root');
        $pass = vc_env('DB_PASS', '');

        $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $name);

        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci",
        ];

        try {
            self::$instance = new PDO($dsn, $user, $pass, $options);
        } catch (PDOException $e) {
            error_log('[VoteChain DB Error] ' . $e->getMessage());
            if (APP_DEBUG) {
                throw $e;
            }
            throw new RuntimeException('Database connection failed. Please verify MySQL service and configuration.');
        }

        return self::$instance;
    }

    public static function resetConnection(): void
    {
        self::$instance = null;
    }
}
