<?php
/**
 * VoteChain Role-Based Access Control (RBAC)
 */

declare(strict_types=1);

function role_home_url(string $roleSlug): string
{
    return match ($roleSlug) {
        'admin' => url('admin/dashboard.php'),
        'election_officer' => url('officer/dashboard.php'),
        'voter' => url('voter/dashboard.php'),
        'candidate' => url('candidate/dashboard.php'),
        default => url('login.php'),
    };
}

function role_login_url(?string $roleSlug = null): string
{
    return match ($roleSlug) {
        'admin' => url('admin/login.php'),
        'election_officer' => url('officer/login.php'),
        'voter' => url('voter/login.php'),
        'candidate' => url('candidate/login.php'),
        default => url('login.php'),
    };
}

function require_auth(PDO $pdo, bool $isJson = false, ?string $loginRedirect = null): array
{
    $user = current_user($pdo);
    if ($user !== null) {
        return $user;
    }

    if ($isJson) {
        json_error('Authentication required. Your session may have expired.', 401);
    }

    if (!empty($_SESSION['vc_session_expired'])) {
        unset($_SESSION['vc_session_expired']);
        set_flash('warning', 'Your session expired due to inactivity. Please log in again.');
    } else {
        set_flash('info', 'Please sign in to access that page.');
    }

    redirect($loginRedirect ?? 'login.php');
}

function require_role(PDO $pdo, array|string $allowedRoles, bool $isJson = false): array
{
    $roles = is_array($allowedRoles) ? $allowedRoles : [$allowedRoles];
    $preferredLogin = count($roles) === 1 ? role_login_url($roles[0]) : url('login.php');
    $user = require_auth($pdo, $isJson, $preferredLogin);

    if (!in_array($user['role_slug'], $roles, true)) {
        log_audit(
            $pdo,
            (int)$user['id'],
            'UNAUTHORIZED_ACCESS',
            'route',
            $_SERVER['REQUEST_URI'] ?? 'unknown',
            'Role ' . $user['role_slug'] . ' attempted to access restricted resource',
            'warning'
        );

        if ($isJson) {
            json_error('Forbidden: You do not have permission to perform this action.', 403);
        }

        http_response_code(403);
        include VOTECHAIN_ROOT . '/errors/403.php';
        exit;
    }

    return $user;
}

function officer_assigned_to_election(PDO $pdo, int $officerUserId, int $electionId): bool
{
    $stmt = $pdo->prepare('SELECT 1 FROM election_officers WHERE election_id = ? AND officer_user_id = ? LIMIT 1');
    $stmt->execute([$electionId, $officerUserId]);
    return (bool)$stmt->fetchColumn();
}

function voter_eligible_for_election(PDO $pdo, int $userId, int $electionId): bool
{
    $stmt = $pdo->prepare("
        SELECT 1
        FROM election_voter_eligibility eve
        INNER JOIN users u ON u.id = eve.user_id
        LEFT JOIN voter_profiles vp ON vp.user_id = u.id
        WHERE eve.election_id = ?
          AND eve.user_id = ?
          AND eve.is_eligible = 1
          AND u.account_status = 'active'
          AND u.verification_status = 'verified'
          AND (vp.id IS NULL OR vp.eligibility_status = 'eligible')
        LIMIT 1
    ");
    $stmt->execute([$electionId, $userId]);
    return (bool)$stmt->fetchColumn();
}
