<?php
require_once __DIR__ . '/includes/bootstrap.php';

if (current_user($pdo) !== null) {
    redirect(role_home_url(current_user($pdo)['role_slug']));
}

$departments = $pdo->query('SELECT id, code, name FROM departments WHERE is_active = 1 ORDER BY name')->fetchAll();
$requireApproval = get_setting($pdo, 'require_admin_approval', '1') === '1';

$errors = [];
$form = [
    'full_name' => '',
    'email' => '',
    'voter_code' => '',
    'department_id' => '',
    'class_group' => '',
];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $form['full_name'] = trim((string)($_POST['full_name'] ?? ''));
    $form['email'] = trim((string)($_POST['email'] ?? ''));
    $form['voter_code'] = strtoupper(trim((string)($_POST['voter_code'] ?? '')));
    $form['department_id'] = (string)($_POST['department_id'] ?? '');
    $form['class_group'] = trim((string)($_POST['class_group'] ?? ''));
    $password = (string)($_POST['password'] ?? '');
    $confirm = (string)($_POST['confirm_password'] ?? '');

    if (mb_strlen($form['full_name']) < 2) {
        $errors[] = 'Full name must be at least 2 characters.';
    }
    if (!filter_var($form['email'], FILTER_VALIDATE_EMAIL)) {
        $errors[] = 'Please provide a valid institutional email address.';
    }
    if ($form['voter_code'] !== '' && !preg_match('/^[A-Z0-9_-]{4,32}$/', $form['voter_code'])) {
        $errors[] = 'Voter ID may contain only letters, numbers, hyphens, and underscores (4-32 chars).';
    }
    if (strlen($password) < 8 || !preg_match('/[A-Za-z]/', $password) || !preg_match('/\d/', $password)) {
        $errors[] = 'Password must be at least 8 characters and include letters and numbers.';
    }
    if ($password !== $confirm) {
        $errors[] = 'Password confirmation does not match.';
    }

    if (empty($errors)) {
        $voterCode = $form['voter_code'] !== '' ? $form['voter_code'] : generate_code('VOT', 6);
        $dupStmt = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?) OR UPPER(user_code) = UPPER(?) LIMIT 1');
        $dupStmt->execute([$form['email'], $voterCode]);
        if ($dupStmt->fetch()) {
            $errors[] = 'An account with that email or Voter ID already exists.';
        }
    }

    if (empty($errors)) {
        $roleId = (int)$pdo->query("SELECT id FROM roles WHERE slug = 'voter' LIMIT 1")->fetchColumn();
        $deptId = $form['department_id'] !== '' ? (int)$form['department_id'] : null;
        $accountStatus = $requireApproval ? 'pending' : 'active';
        $verStatus = $requireApproval ? 'unverified' : 'verified';
        $eligStatus = $requireApproval ? 'pending_review' : 'eligible';

        $pdo->beginTransaction();
        try {
            $ins = $pdo->prepare("
                INSERT INTO users (role_id, department_id, user_code, full_name, email, password_hash, class_group, account_status, verification_status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ");
            $ins->execute([
                $roleId,
                $deptId,
                $voterCode,
                $form['full_name'],
                strtolower($form['email']),
                password_hash($password, PASSWORD_BCRYPT),
                $form['class_group'] ?: null,
                $accountStatus,
                $verStatus,
            ]);
            $newUserId = (int)$pdo->lastInsertId();

            $vp = $pdo->prepare("
                INSERT INTO voter_profiles (user_id, voter_identifier, department_id, class_group, eligibility_status, registration_source)
                VALUES (?, ?, ?, ?, ?, 'self')
            ");
            $vp->execute([$newUserId, $voterCode, $deptId, $form['class_group'] ?: null, $eligStatus]);

            $pdo->commit();

            log_audit($pdo, $newUserId, 'VOTER_REGISTERED', 'user', (string)$newUserId, 'Self-registration submitted (' . $accountStatus . ')', 'success');
            if ($requireApproval) {
                notify_role_users(
                    $pdo,
                    ['admin', 'election_officer'],
                    'voter_registration_pending',
                    'New Voter Registration Pending Review',
                    $form['full_name'] . ' (' . $voterCode . ') registered and awaits verification.',
                    'info'
                );
                set_flash('success', "Registration submitted! Your Voter ID is {$voterCode}. An administrator will verify your account shortly.");
            } else {
                set_flash('success', "Account created! Your Voter ID is {$voterCode}. You may now sign in.");
            }
            redirect('login.php');
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            error_log('[VoteChain Register] ' . $e->getMessage());
            $errors[] = 'Unable to complete registration. Please try again.';
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Voter Registration — VoteChain</title>
  <link rel="icon" type="image/svg+xml" href="<?= e(url('assets/images/favicon.svg')) ?>">
  <link rel="stylesheet" href="<?= e(url('assets/css/style.css')) ?>">
  <script src="https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js" defer></script>
</head>
<body>
<div class="auth-page">
  <section class="auth-showcase">
    <div>
      <a href="<?= e(url('index.php')) ?>" class="brand" style="color:#fff;">
        <img src="<?= e(url('assets/images/logo.svg')) ?>" alt="VoteChain">
        <span>VoteChain</span>
      </a>
    </div>
    <div style="max-width:440px;">
      <h1 style="color:#fff;font-size:2.1rem;margin-bottom:1rem;">Institutional Voter Enrollment</h1>
      <p style="color:#CBD5E1;font-size:0.96rem;">
        Register with your institutional details to receive verified access to upcoming elections.
        <?= $requireApproval ? 'Institutional policy requires administrator verification before casting a ballot.' : 'Accounts are activated immediately upon valid registration.' ?>
      </p>
    </div>
    <div style="font-size:0.82rem;color:#94A3B8;">Protected by VoteChain Identity Governance</div>
  </section>

  <section class="auth-form-panel">
    <div class="auth-card" style="max-width:540px;">
      <h2 style="font-size:1.5rem;margin-bottom:0.35rem;">Create Voter Account</h2>
      <p style="color:var(--vc-muted);font-size:0.88rem;margin-bottom:1.25rem;">Enter your institutional details below.</p>

      <?php if (!empty($errors)): ?>
        <div class="alert alert-danger" role="alert">
          <ul style="margin:0;padding-left:1.1rem;">
            <?php foreach ($errors as $err): ?>
              <li><?= e($err) ?></li>
            <?php endforeach; ?>
          </ul>
        </div>
      <?php endif; ?>

      <form method="POST" action="<?= e(url('register.php')) ?>">
        <?= csrf_field() ?>
        <div class="form-grid">
          <div class="form-group full">
            <label class="form-label" for="full_name">Full Name</label>
            <input class="form-control" type="text" id="full_name" name="full_name" value="<?= e($form['full_name']) ?>" required>
          </div>

          <div class="form-group">
            <label class="form-label" for="email">Institutional Email</label>
            <input class="form-control" type="email" id="email" name="email" value="<?= e($form['email']) ?>" required>
          </div>

          <div class="form-group">
            <label class="form-label" for="voter_code">Voter / Student ID <span style="font-weight:400;color:var(--vc-muted);">(optional)</span></label>
            <input class="form-control" type="text" id="voter_code" name="voter_code" value="<?= e($form['voter_code']) ?>" placeholder="Auto-generated if blank">
          </div>

          <div class="form-group">
            <label class="form-label" for="department_id">Department</label>
            <select class="form-select" id="department_id" name="department_id">
              <option value="">Select department...</option>
              <?php foreach ($departments as $dept): ?>
                <option value="<?= (int)$dept['id'] ?>" <?= $form['department_id'] == $dept['id'] ? 'selected' : '' ?>>
                  <?= e($dept['name']) ?>
                </option>
              <?php endforeach; ?>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="class_group">Class / Group</label>
            <input class="form-control" type="text" id="class_group" name="class_group" value="<?= e($form['class_group']) ?>" placeholder="e.g. CS-2026-A">
          </div>

          <div class="form-group">
            <label class="form-label" for="regPassword">Password</label>
            <div class="password-wrap">
              <input class="form-control" type="password" id="regPassword" name="password" required minlength="8">
              <button type="button" class="password-toggle" data-toggle-password="regPassword" aria-label="Show password">
                <i data-lucide="eye" style="width:17px;height:17px;"></i>
              </button>
            </div>
            <span class="form-hint">Min 8 characters with letters &amp; numbers.</span>
          </div>

          <div class="form-group">
            <label class="form-label" for="regConfirm">Confirm Password</label>
            <input class="form-control" type="password" id="regConfirm" name="confirm_password" required minlength="8">
          </div>
        </div>

        <button type="submit" class="btn btn-primary btn-block btn-lg">Register Account</button>
      </form>

      <p style="text-align:center;margin:1.25rem 0 0;font-size:0.88rem;color:var(--vc-muted);">
        Already registered? <a href="<?= e(url('login.php')) ?>" style="font-weight:600;">Sign in</a>
      </p>
    </div>
  </section>
</div>
<script src="<?= e(url('assets/js/app.js')) ?>"></script>
</body>
</html>
