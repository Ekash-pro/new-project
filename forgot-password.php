<?php
require_once __DIR__ . '/includes/bootstrap.php';

$message = null;
$devResetLink = null;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $email = trim((string)($_POST['email'] ?? ''));
    if (filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $stmt = $pdo->prepare('SELECT id, email FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1');
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        if ($user) {
            $rawToken = bin2hex(random_bytes(24));
            $tokenHash = hash('sha256', $rawToken);
            $ins = $pdo->prepare('INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 1 HOUR))');
            $ins->execute([(int)$user['id'], $tokenHash]);
            log_audit($pdo, (int)$user['id'], 'PASSWORD_RESET_REQUESTED', 'user', (string)$user['id'], 'Password reset token issued', 'success');

            // In local evaluation mode where SMTP is disabled, surface reset link cleanly on-screen
            if (APP_ENV === 'local' && get_setting($pdo, 'email_notifications_enabled', '0') !== '1') {
                $devResetLink = url('reset-password.php?token=' . urlencode($rawToken));
            }
        }
        $message = 'If an account matches that email, password reset instructions have been issued.';
    } else {
        $message = 'Please enter a valid email address.';
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Forgot Password — VoteChain</title>
  <link rel="icon" type="image/svg+xml" href="<?= e(url('assets/images/favicon.svg')) ?>">
  <link rel="stylesheet" href="<?= e(url('assets/css/style.css')) ?>">
</head>
<body style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:1.5rem;">
  <div class="auth-card">
    <h2 style="margin-bottom:0.4rem;">Reset Your Password</h2>
    <p style="color:var(--vc-muted);font-size:0.9rem;margin-bottom:1.25rem;">Enter your account email to generate a secure 1-hour reset link.</p>

    <?php if ($message): ?>
      <div class="alert alert-info"><?= e($message) ?></div>
    <?php endif; ?>

    <?php if ($devResetLink): ?>
      <div class="alert alert-warning" style="word-break:break-all;">
        <div>
          <strong>Local Dev Reset Link (SMTP off):</strong><br>
          <a href="<?= e($devResetLink) ?>"><?= e($devResetLink) ?></a>
        </div>
      </div>
    <?php endif; ?>

    <form method="POST" action="<?= e(url('forgot-password.php')) ?>">
      <?= csrf_field() ?>
      <div class="form-group">
        <label class="form-label" for="email">Institutional Email</label>
        <input class="form-control" type="email" id="email" name="email" required placeholder="you@votechain.edu">
      </div>
      <button type="submit" class="btn btn-primary btn-block">Generate Reset Link</button>
    </form>

    <p style="text-align:center;margin:1.25rem 0 0;font-size:0.86rem;">
      <a href="<?= e(url('login.php')) ?>">Back to Login</a>
    </p>
  </div>
</body>
</html>
