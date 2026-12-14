<?php
require_once __DIR__ . '/includes/bootstrap.php';

$token = trim((string)($_GET['token'] ?? $_POST['token'] ?? ''));
$tokenHash = $token !== '' ? hash('sha256', $token) : '';
$error = null;

$stmt = $pdo->prepare("
    SELECT prt.id, prt.user_id
    FROM password_reset_tokens prt
    WHERE prt.token_hash = ?
      AND prt.used_at IS NULL
      AND prt.expires_at > NOW()
    LIMIT 1
");
$stmt->execute([$tokenHash]);
$tokenRow = $stmt->fetch();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $pass = (string)($_POST['password'] ?? '');
    $confirm = (string)($_POST['confirm_password'] ?? '');

    if (!$tokenRow) {
        $error = 'Reset token is invalid or has expired.';
    } elseif (strlen($pass) < 8) {
        $error = 'Password must be at least 8 characters.';
    } elseif ($pass !== $confirm) {
        $error = 'Password confirmation does not match.';
    } else {
        $pdo->beginTransaction();
        $upd = $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?');
        $upd->execute([password_hash($pass, PASSWORD_BCRYPT), (int)$tokenRow['user_id']]);

        $mark = $pdo->prepare('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = ?');
        $mark->execute([(int)$tokenRow['id']]);
        $pdo->commit();

        log_audit($pdo, (int)$tokenRow['user_id'], 'PASSWORD_RESET_COMPLETED', 'user', (string)$tokenRow['user_id'], 'Password updated via reset token', 'success');
        set_flash('success', 'Password updated successfully. You may now sign in.');
        redirect('login.php');
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Set New Password — VoteChain</title>
  <link rel="icon" type="image/svg+xml" href="<?= e(url('assets/images/favicon.svg')) ?>">
  <link rel="stylesheet" href="<?= e(url('assets/css/style.css')) ?>">
</head>
<body style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:1.5rem;">
  <div class="auth-card">
    <h2 style="margin-bottom:0.4rem;">Choose a New Password</h2>
    <?php if ($error): ?>
      <div class="alert alert-danger"><?= e($error) ?></div>
    <?php endif; ?>

    <?php if (!$tokenRow): ?>
      <div class="alert alert-warning">This password reset link is invalid or expired.</div>
      <a href="<?= e(url('forgot-password.php')) ?>" class="btn btn-primary btn-block">Request a New Link</a>
    <?php else: ?>
      <form method="POST" action="<?= e(url('reset-password.php')) ?>">
        <?= csrf_field() ?>
        <input type="hidden" name="token" value="<?= e($token) ?>">
        <div class="form-group">
          <label class="form-label" for="password">New Password</label>
          <input class="form-control" type="password" id="password" name="password" required minlength="8">
        </div>
        <div class="form-group">
          <label class="form-label" for="confirm_password">Confirm Password</label>
          <input class="form-control" type="password" id="confirm_password" name="confirm_password" required minlength="8">
        </div>
        <button type="submit" class="btn btn-primary btn-block">Update Password</button>
      </form>
    <?php endif; ?>
  </div>
</body>
</html>
