<?php
/**
 * VoteChain Authentication, Session Security, & Login Throttling
 */

declare(strict_types=1);

function start_secure_session(PDO $pdo): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || ((int)($_SERVER['SERVER_PORT'] ?? 80) === 443);

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.cookie_httponly', '1');

    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'domain' => '',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);

    session_name('VOTECHAIN_SESS');
    session_start();

    // Enforce idle session timeout
    if (isset($_SESSION['vc_user_id'])) {
        $timeoutMins = max(5, (int)get_setting($pdo, 'session_timeout_minutes', '45'));
        $lastActive = (int)($_SESSION['vc_last_activity'] ?? time());
        if ((time() - $lastActive) > ($timeoutMins * 60)) {
            $uid = (int)$_SESSION['vc_user_id'];
            log_audit($pdo, $uid, 'SESSION_EXPIRED', 'user', (string)$uid, 'Session timed out due to inactivity', 'warning');
            session_unset();
            session_destroy();
            session_start();
            $_SESSION['vc_session_expired'] = true;
            return;
        }
        $_SESSION['vc_last_activity'] = time();
    }
}

function check_login_throttle(PDO $pdo, string $identifier): array
{
    $maxAttempts = max(3, (int)get_setting($pdo, 'max_login_attempts', '5'));
    $lockoutMins = max(1, (int)get_setting($pdo, 'lockout_minutes', '15'));
    $ip = client_ip();

    $stmt = $pdo->prepare("
        SELECT COUNT(*) AS fail_count, MAX(attempted_at) AS last_attempt
        FROM login_attempts
        WHERE (identifier = ? OR ip_address = ?)
          AND is_success = 0
          AND attempted_at >= DATE_SUB(NOW(), INTERVAL ? MINUTE)
    ");
    $stmt->execute([strtolower($identifier), $ip, $lockoutMins]);
    $row = $stmt->fetch();

    $fails = (int)($row['fail_count'] ?? 0);
    if ($fails >= $maxAttempts) {
        return [
            'blocked' => true,
            'remaining_minutes' => $lockoutMins,
            'message' => "Too many failed login attempts. Please wait {$lockoutMins} minutes before trying again.",
        ];
    }

    return ['blocked' => false, 'remaining_attempts' => $maxAttempts - $fails];
}

function record_login_attempt(PDO $pdo, string $identifier, bool $success): void
{
    $stmt = $pdo->prepare('INSERT INTO login_attempts (identifier, ip_address, is_success) VALUES (?, ?, ?)');
    $stmt->execute([strtolower($identifier), client_ip(), $success ? 1 : 0]);
}

function attempt_login(PDO $pdo, string $identifier, string $password, ?string $expectedRole = null): array
{
    $idClean = trim($identifier);
    if ($idClean === '' || $password === '') {
        return ['ok' => false, 'error' => 'Please enter both your email/ID and password.'];
    }

    $throttle = check_login_throttle($pdo, $idClean);
    if ($throttle['blocked']) {
        log_audit($pdo, null, 'LOGIN_THROTTLED', 'auth', $idClean, 'Blocked due to repeated failed attempts', 'warning');
        return ['ok' => false, 'error' => $throttle['message']];
    }

    $stmt = $pdo->prepare("
        SELECT u.*, r.slug AS role_slug, r.name AS role_name, d.name AS department_name
        FROM users u
        INNER JOIN roles r ON r.id = u.role_id
        LEFT JOIN departments d ON d.id = u.department_id
        WHERE LOWER(u.email) = LOWER(?) OR UPPER(u.user_code) = UPPER(?)
        LIMIT 1
    ");
    $stmt->execute([$idClean, $idClean]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password_hash'])) {
        record_login_attempt($pdo, $idClean, false);
        log_audit($pdo, $user ? (int)$user['id'] : null, 'USER_LOGIN_FAILED', 'user', $idClean, 'Invalid credentials supplied', 'failure');
        return ['ok' => false, 'error' => 'Invalid email/ID or password.'];
    }

    if ($expectedRole !== null && $user['role_slug'] !== $expectedRole) {
        log_audit($pdo, (int)$user['id'], 'ROLE_MISMATCH_LOGIN', 'user', (string)$user['id'], "Attempted {$expectedRole} login with {$user['role_slug']} account", 'warning');
        return [
            'ok' => false,
            'error' => 'This account belongs to the ' . $user['role_name'] . ' portal. Please switch to the matching sign-in tab above.',
        ];
    }

    if ($user['account_status'] === 'pending') {
        return ['ok' => false, 'error' => 'Your account is pending administrator approval.'];
    }

    if ($user['account_status'] !== 'active') {
        return ['ok' => false, 'error' => 'Your account is currently ' . $user['account_status'] . '. Contact an administrator.'];
    }

    complete_user_session($pdo, $user);
    record_login_attempt($pdo, $idClean, true);
    log_audit($pdo, (int)$user['id'], 'USER_LOGIN', 'user', (string)$user['id'], 'Authenticated successfully as ' . $user['role_slug'], 'success');

    return ['ok' => true, 'user' => $user];
}

function demo_accounts_catalog(): array
{
    return [
        'voter_1' => [
            'role' => 'voter',
            'label' => 'Demo Voter (Aarav)',
            'badge' => 'Voter',
            'identifier' => 'voter1@votechain.edu',
            'password' => 'Voter@1234',
        ],
        'voter_2' => [
            'role' => 'voter',
            'label' => 'Demo Voter 2 (Sofia)',
            'badge' => 'Voter',
            'identifier' => 'voter2@votechain.edu',
            'password' => 'Voter@1234',
        ],
        'candidate' => [
            'role' => 'candidate',
            'label' => 'Demo Candidate (Dr. Priya)',
            'badge' => 'Candidate',
            'identifier' => 'candidate1@votechain.edu',
            'password' => 'Candidate@1234',
        ],
        'admin' => [
            'role' => 'admin',
            'label' => 'Demo Administrator',
            'badge' => 'Admin',
            'identifier' => 'admin@votechain.edu',
            'password' => 'Admin@1234',
        ],
        'election_officer' => [
            'role' => 'election_officer',
            'label' => 'Demo Election Officer',
            'badge' => 'Officer',
            'identifier' => 'officer@votechain.edu',
            'password' => 'Officer@1234',
        ],
    ];
}

function complete_user_session(PDO $pdo, array $user): void
{
    if (session_status() === PHP_SESSION_ACTIVE && !headers_sent()) {
        session_regenerate_id(true);
    }

    $_SESSION['vc_user_id'] = (int)$user['id'];
    $_SESSION['vc_role'] = $user['role_slug'];
    $_SESSION['vc_last_activity'] = time();
    unset($_SESSION['vc_session_expired']);

    $upd = $pdo->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?');
    $upd->execute([(int)$user['id']]);
}

function current_user(PDO $pdo): ?array
{
    static $cachedUser = false;
    if ($cachedUser !== false) {
        return $cachedUser;
    }

    $uid = $_SESSION['vc_user_id'] ?? null;
    if (!$uid) {
        $cachedUser = null;
        return null;
    }

    $stmt = $pdo->prepare("
        SELECT u.id, u.role_id, u.department_id, u.user_code, u.full_name, u.email,
               u.class_group, u.avatar_path, u.account_status, u.verification_status,
               u.biometric_enabled, u.last_login_at, u.created_at,
               r.slug AS role_slug, r.name AS role_name,
               d.name AS department_name, d.code AS department_code
        FROM users u
        INNER JOIN roles r ON r.id = u.role_id
        LEFT JOIN departments d ON d.id = u.department_id
        WHERE u.id = ? AND u.account_status = 'active'
        LIMIT 1
    ");
    $stmt->execute([(int)$uid]);
    $user = $stmt->fetch();

    if (!$user) {
        $cachedUser = null;
        unset($_SESSION['vc_user_id'], $_SESSION['vc_role']);
        return null;
    }

    $cachedUser = $user;
    return $cachedUser;
}

function logout_user(PDO $pdo): void
{
    $uid = isset($_SESSION['vc_user_id']) ? (int)$_SESSION['vc_user_id'] : null;
    if ($uid) {
        log_audit($pdo, $uid, 'USER_LOGOUT', 'user', (string)$uid, 'User signed out', 'success');
    }
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
    }
    session_destroy();
}
