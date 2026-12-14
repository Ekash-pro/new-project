<?php
/**
 * VoteChain Application Configuration
 */

declare(strict_types=1);

if (!defined('VOTECHAIN_ROOT')) {
    define('VOTECHAIN_ROOT', dirname(__DIR__));
}

/**
 * Lightweight .env loader (avoids external composer dependency requirement on XAMPP).
 */
function vc_load_env(string $envPath): void
{
    if (!is_file($envPath) || !is_readable($envPath)) {
        return;
    }

    $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return;
    }

    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#')) {
            continue;
        }
        $pos = strpos($trimmed, '=');
        if ($pos === false) {
            continue;
        }
        $key = trim(substr($trimmed, 0, $pos));
        $val = trim(substr($trimmed, $pos + 1));
        $val = trim($val, "\"'");
        if ($key !== '' && getenv($key) === false) {
            putenv("$key=$val");
            $_ENV[$key] = $val;
        }
    }
}

vc_load_env(VOTECHAIN_ROOT . '/.env');

function vc_env(string $key, string $default = ''): string
{
    $val = getenv($key);
    return ($val !== false && $val !== '') ? (string)$val : $default;
}

/**
 * Auto-detect base URL path so VoteChain works cleanly both under
 * http://localhost/votechain and http://localhost:8000/.
 */
function vc_detect_base_url(): string
{
    $configured = vc_env('APP_URL');
    if ($configured !== '' && php_sapi_name() === 'cli') {
        return rtrim($configured, '/');
    }

    if (php_sapi_name() === 'cli' || !isset($_SERVER['SCRIPT_NAME'])) {
        return '';
    }

    $docRoot = realpath($_SERVER['DOCUMENT_ROOT'] ?? '');
    $appRoot = realpath(VOTECHAIN_ROOT);

    if ($docRoot && $appRoot) {
        $docRootNorm = str_replace('\\', '/', rtrim($docRoot, '/\\'));
        $appRootNorm = str_replace('\\', '/', rtrim($appRoot, '/\\'));
        if (stripos($appRootNorm, $docRootNorm) === 0) {
            $rel = substr($appRootNorm, strlen($docRootNorm));
            return $rel === '' ? '' : '/' . ltrim($rel, '/');
        }
    }

    return '';
}

define('APP_NAME', 'VoteChain');
define('APP_VERSION', '1.0.0');
define('APP_ENV', vc_env('APP_ENV', 'local'));
define('APP_DEBUG', vc_env('APP_DEBUG', 'false') === 'true');
define('BASE_URL', vc_detect_base_url());
define('UPLOAD_MAX_BYTES', 2 * 1024 * 1024); // 2 MB
define('ALLOWED_IMAGE_MIMES', ['image/jpeg', 'image/png', 'image/webp']);
