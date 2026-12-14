<?php
/**
 * Shared User Profile & Account Security View
 */
declare(strict_types=1);

$uid = (int)$currentUser['id'];
$departments = $pdo->query('SELECT id, name FROM departments WHERE is_active = 1 ORDER BY name')->fetchAll();
$biometricEnabled = get_setting($pdo, 'biometric_provider_enabled', '0') === '1';

$candProfile = null;
if ($currentUser['role_slug'] === 'candidate') {
    $cpStmt = $pdo->prepare('SELECT * FROM candidate_profiles WHERE user_id = ? LIMIT 1');
    $cpStmt->execute([$uid]);
    $candProfile = $cpStmt->fetch();
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $action = (string)($_POST['form_action'] ?? '');

    if ($action === 'update_profile') {
        $fullName = trim((string)($_POST['full_name'] ?? ''));
        $classGroup = trim((string)($_POST['class_group'] ?? ''));
        $avatarPath = $currentUser['avatar_path'];

        if (!empty($_FILES['avatar']['name'])) {
            $up = handle_image_upload($_FILES['avatar'], 'profiles');
            if (!$up['ok']) {
                set_flash('error', $up['error']);
                redirect($_SERVER['PHP_SELF']);
            }
            $avatarPath = $up['path'];
        }

        if (mb_strlen($fullName) >= 2) {
            $pdo->prepare('UPDATE users SET full_name = ?, class_group = ?, avatar_path = ? WHERE id = ?')
                ->execute([$fullName, $classGroup ?: null, $avatarPath, $uid]);

            if ($currentUser['role_slug'] === 'candidate' && $candProfile) {
                $bio = trim((string)($_POST['short_bio'] ?? ''));
                $manifesto = trim((string)($_POST['manifesto'] ?? ''));
                $pdo->prepare('UPDATE candidate_profiles SET full_name = ?, short_bio = ?, manifesto = ? WHERE user_id = ?')
                    ->execute([$fullName, $bio, $manifesto, $uid]);
            }

            log_audit($pdo, $uid, 'PROFILE_UPDATED', 'user', (string)$uid, 'Updated profile details', 'success');
            set_flash('success', 'Profile updated successfully.');
        }
        redirect($_SERVER['PHP_SELF']);
    } elseif ($action === 'change_password') {
        $curr = (string)($_POST['current_password'] ?? '');
        $newP = (string)($_POST['new_password'] ?? '');
        $conf = (string)($_POST['confirm_password'] ?? '');

        $hash = (string)$pdo->query("SELECT password_hash FROM users WHERE id = $uid LIMIT 1")->fetchColumn();
        if (!password_verify($curr, $hash)) {
            set_flash('error', 'Current password is incorrect.');
        } elseif (strlen($newP) < 8) {
            set_flash('error', 'New password must be at least 8 characters.');
        } elseif ($newP !== $conf) {
            set_flash('error', 'New password confirmation does not match.');
        } else {
            $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
                ->execute([password_hash($newP, PASSWORD_BCRYPT), $uid]);
            log_audit($pdo, $uid, 'PASSWORD_CHANGED', 'user', (string)$uid, 'Changed account password', 'success');
            set_flash('success', 'Password changed securely.');
        }
        redirect($_SERVER['PHP_SELF']);
    }
}
?>
<div class="page-header">
  <div>
    <h1 class="page-title">My Profile &amp; Security</h1>
    <p class="card-subtitle">Manage your personal details, password security, and verification status.</p>
  </div>
</div>

<div class="grid-2">
  <div class="card">
    <div style="display:flex;align-items:center;gap:1rem;margin-bottom:1.25rem;">
      <div class="avatar-circle" style="width:60px;height:60px;font-size:1.35rem;">
        <?php if (!empty($currentUser['avatar_path'])): ?>
          <img src="<?= e(url($currentUser['avatar_path'])) ?>" alt="">
        <?php else: ?>
          <?= e(strtoupper(substr($currentUser['full_name'], 0, 1))) ?>
        <?php endif; ?>
      </div>
      <div>
        <h2 style="margin:0;"><?= e($currentUser['full_name']) ?></h2>
        <div style="color:var(--vc-muted);font-size:0.86rem;">
          <code><?= e($currentUser['user_code']) ?></code> &middot; <?= e($currentUser['role_name']) ?>
        </div>
        <div style="margin-top:0.35rem;display:flex;gap:0.4rem;">
          <span class="badge <?= status_badge_class($currentUser['account_status']) ?>"><?= e($currentUser['account_status']) ?></span>
          <span class="badge <?= status_badge_class($currentUser['verification_status']) ?>"><?= e($currentUser['verification_status']) ?></span>
        </div>
      </div>
    </div>

    <form method="POST" enctype="multipart/form-data">
      <?= csrf_field() ?>
      <input type="hidden" name="form_action" value="update_profile">
      <div class="form-group">
        <label class="form-label">Full Name</label>
        <input class="form-control" type="text" name="full_name" value="<?= e($currentUser['full_name']) ?>" required>
      </div>
      <div class="form-group">
        <label class="form-label">Email Address</label>
        <input class="form-control" type="email" value="<?= e($currentUser['email']) ?>" disabled>
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label">Department</label>
          <input class="form-control" type="text" value="<?= e($currentUser['department_name'] ?? 'General') ?>" disabled>
        </div>
        <div class="form-group">
          <label class="form-label">Class / Group</label>
          <input class="form-control" type="text" name="class_group" value="<?= e($currentUser['class_group'] ?? '') ?>">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Profile Photograph</label>
        <input class="form-control" type="file" name="avatar" accept="image/jpeg,image/png,image/webp">
      </div>

      <?php if ($candProfile): ?>
        <div class="form-group">
          <label class="form-label">Candidate Short Biography</label>
          <textarea class="form-control" name="short_bio" rows="2"><?= e($candProfile['short_bio'] ?? '') ?></textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Candidate Manifesto</label>
          <textarea class="form-control" name="manifesto" rows="3"><?= e($candProfile['manifesto'] ?? '') ?></textarea>
        </div>
      <?php endif; ?>

      <button type="submit" class="btn btn-primary">Update Profile</button>
    </form>
  </div>

  <div style="display:grid;gap:1.25rem;align-content:start;">
    <div class="card">
      <h2 class="card-title" style="margin-bottom:1rem;">Change Password</h2>
      <form method="POST">
        <?= csrf_field() ?>
        <input type="hidden" name="form_action" value="change_password">
        <div class="form-group">
          <label class="form-label">Current Password</label>
          <input class="form-control" type="password" name="current_password" required>
        </div>
        <div class="form-group">
          <label class="form-label">New Password</label>
          <input class="form-control" type="password" name="new_password" required minlength="8">
        </div>
        <div class="form-group">
          <label class="form-label">Confirm New Password</label>
          <input class="form-control" type="password" name="confirm_password" required minlength="8">
        </div>
        <button type="submit" class="btn btn-navy">Update Password</button>
      </form>
    </div>

    <div class="card">
      <h2 class="card-title" style="margin-bottom:0.75rem;">Account Security Summary</h2>
      <div style="display:grid;gap:0.5rem;font-size:0.88rem;color:var(--vc-muted);">
        <div>Last Sign In: <strong style="color:var(--vc-navy);"><?= e(format_datetime($currentUser['last_login_at'])) ?></strong></div>
        <div>Account Created: <strong style="color:var(--vc-navy);"><?= e(format_datetime($currentUser['created_at'])) ?></strong></div>
        <div>Biometric / Passkey Integration:
          <strong style="color:var(--vc-navy);"><?= $biometricEnabled ? 'Enabled (WebAuthn Provider)' : 'Disabled (Password Auth Active)' ?></strong>
        </div>
      </div>
    </div>
  </div>
</div>
