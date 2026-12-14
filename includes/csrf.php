<?php
/**
 * VoteChain CSRF Protection Helper
 */

declare(strict_types=1);

function csrf_token(): string
{
    if (empty($_SESSION['vc_csrf_token'])) {
        $_SESSION['vc_csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['vc_csrf_token'];
}

function csrf_field(): string
{
    return '<input type="hidden" name="csrf_token" value="' . e(csrf_token()) . '">';
}

function csrf_meta(): string
{
    return '<meta name="csrf-token" content="' . e(csrf_token()) . '">';
}

function verify_csrf(?string $provided = null): bool
{
    $sessionToken = $_SESSION['vc_csrf_token'] ?? '';
    if ($sessionToken === '') {
        return false;
    }

    $token = $provided
        ?? $_POST['csrf_token']
        ?? $_SERVER['HTTP_X_CSRF_TOKEN']
        ?? '';

    if (!is_string($token) || $token === '') {
        return false;
    }

    return hash_equals($sessionToken, $token);
}

function require_csrf(?string $provided = null, bool $isJson = false): void
{
    if (verify_csrf($provided)) {
        return;
    }

    if ($isJson) {
        json_error('Invalid or expired CSRF security token. Please refresh and try again.', 403);
    }

    http_response_code(403);
    include VOTECHAIN_ROOT . '/errors/403.php';
    exit;
}
