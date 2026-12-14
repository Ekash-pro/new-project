<?php
/**
 * Shared Role-Aware Login View (Universal + Dedicated Admin / Voter / Candidate / Officer Portals)
 * Expects $loginPortal = [
 *   'role' => null | 'admin' | 'voter' | 'candidate' | 'election_officer',
 *   'key'  => 'all' | 'admin' | 'voter' | 'candidate' | 'officer',
 *   'title' => string,
 *   'subtitle' => string,
 *   'showcase_badge' => string,
 *   'showcase_title' => string,
 *   'showcase_desc' => string,
 *   'identifier_placeholder' => string,
 *   'accent_gradient' => string,
 *   'form_action' => string,
 * ]
 */
declare(strict_types=1);

$existingUser = current_user($pdo);
if ($existingUser !== null) {
    redirect(role_home_url($existingUser['role_slug']));
}

$expectedRole = $loginPortal['role'] ?? null;
$portalKey = $loginPortal['key'] ?? 'all';
$error = null;
$rememberedId = $_COOKIE['vc_remember_id_' . $portalKey] ?? ($_COOKIE['vc_remember_id'] ?? '');
$biometricEnabled = get_setting($pdo, 'biometric_provider_enabled', '0') === '1';
$demoCatalog = demo_accounts_catalog();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();

    // One-click Demo Login handler (local evaluation environment only)
    $demoKey = (string)($_POST['demo_login'] ?? '');
    if ($demoKey !== '') {
        if (APP_ENV !== 'local' || !isset($demoCatalog[$demoKey])) {
            $error = 'Demo login is unavailable in this environment.';
        } else {
            $demo = $demoCatalog[$demoKey];
            $result = attempt_login($pdo, $demo['identifier'], $demo['password'], $expectedRole);
            if ($result['ok']) {
                redirect(role_home_url($result['user']['role_slug']));
            }
            $error = $result['error'];
        }
    } else {
        $identifier = trim((string)($_POST['identifier'] ?? ''));
        $password = (string)($_POST['password'] ?? '');
        $remember = !empty($_POST['remember_me']);

        $result = attempt_login($pdo, $identifier, $password, $expectedRole);
        if ($result['ok']) {
            $cookieName = 'vc_remember_id_' . $portalKey;
            if ($remember) {
                setcookie($cookieName, $identifier, [
                    'expires' => time() + (86400 * 30),
                    'path' => '/',
                    'httponly' => true,
                    'samesite' => 'Lax',
                ]);
            } else {
                setcookie($cookieName, '', time() - 3600, '/');
            }
            redirect(role_home_url($result['user']['role_slug']));
        }
        $error = $result['error'];
        $rememberedId = $identifier;
    }
}

$flash = get_flash();
$portalTabs = [
    'all' => ['label' => 'All Portals', 'href' => url('login.php')],
    'voter' => ['label' => 'User / Voter', 'href' => url('voter/login.php')],
    'candidate' => ['label' => 'Candidate', 'href' => url('candidate/login.php')],
    'admin' => ['label' => 'Admin', 'href' => url('admin/login.php')],
    'officer' => ['label' => 'Officer', 'href' => url('officer/login.php')],
];

// Filter demo buttons shown based on current portal (show matching role on dedicated pages, all roles on universal login)
$visibleDemos = array_filter(
    $demoCatalog,
    fn($item) => $expectedRole === null || $item['role'] === $expectedRole
);
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <?= csrf_meta() ?>
  <title><?= e($loginPortal['title']) ?> — VoteChain</title>
  <link rel="icon" type="image/svg+xml" href="<?= e(url('assets/images/favicon.svg')) ?>">
  <link rel="stylesheet" href="<?= e(url('assets/css/style.css')) ?>">
  <script src="https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js" defer></script>
  <style>
    .portal-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      padding: 0.35rem;
      background: #F1F5F9;
      border-radius: 12px;
      margin-bottom: 1.35rem;
    }
    .portal-tab {
      flex: 1 1 auto;
      text-align: center;
      padding: 0.42rem 0.65rem;
      border-radius: 8px;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--vc-muted);
      transition: all 0.18s ease;
      white-space: nowrap;
    }
    .portal-tab:hover {
      color: var(--vc-navy);
      background: rgba(255,255,255,0.6);
    }
    .portal-tab.active {
      background: var(--vc-surface);
      color: var(--vc-indigo);
      box-shadow: var(--vc-shadow-xs);
    }
    .demo-login-box {
      margin-top: 1.35rem;
      padding-top: 1.1rem;
      border-top: 1px solid var(--vc-border);
    }
    .demo-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: 0.5rem;
      margin-top: 0.65rem;
    }
    .demo-btn {
      width: 100%;
      justify-content: space-between;
      text-align: left;
      padding: 0.55rem 0.75rem;
      font-size: 0.8rem;
    }
  </style>
</head>
<body>
<div class="auth-page">
  <section class="auth-showcase" style="<?= e($loginPortal['accent_gradient'] ?? '') ?>">
    <div>
      <a href="<?= e(url('index.php')) ?>" class="brand" style="color:#fff;">
        <img src="<?= e(url('assets/images/logo.svg')) ?>" alt="VoteChain">
        <span>VoteChain</span>
      </a>
    </div>

    <div style="max-width:440px;">
      <div class="badge badge-info" style="background:rgba(59,130,246,0.22);color:#BFDBFE;margin-bottom:1rem;">
        <?= e($loginPortal['showcase_badge']) ?>
      </div>
      <h1 style="color:#fff;font-size:2.15rem;margin-bottom:1rem;"><?= e($loginPortal['showcase_title']) ?></h1>
      <p style="color:#CBD5E1;font-size:0.98rem;"><?= e($loginPortal['showcase_desc']) ?></p>
    </div>

    <div style="font-size:0.82rem;color:#94A3B8;">
      Need help? Visit <a href="<?= e(url('help.php')) ?>" style="color:#93C5FD;">Help &amp; Support</a> or switch portals anytime.
    </div>
  </section>

  <section class="auth-form-panel">
    <div class="auth-card" style="max-width:500px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;">
        <a href="<?= e(url('index.php')) ?>" style="font-size:0.85rem;color:var(--vc-muted);display:inline-flex;align-items:center;gap:0.3rem;">
          <i data-lucide="arrow-left" style="width:15px;height:15px;"></i> Home
        </a>
        <span class="badge badge-neutral"><?= e($loginPortal['portal_badge'] ?? 'Encrypted Session') ?></span>
      </div>

      <nav class="portal-tabs" aria-label="Select login portal">
        <?php foreach ($portalTabs as $k => $tab): ?>
          <a href="<?= e($tab['href']) ?>" class="portal-tab <?= $portalKey === $k ? 'active' : '' ?>">
            <?= e($tab['label']) ?>
          </a>
        <?php endforeach; ?>
      </nav>

      <h2 style="font-size:1.5rem;margin-bottom:0.3rem;"><?= e($loginPortal['title']) ?></h2>
      <p style="color:var(--vc-muted);font-size:0.88rem;margin-bottom:1.2rem;"><?= e($loginPortal['subtitle']) ?></p>

      <?php if ($flash): ?>
        <div class="alert alert-<?= e($flash['type'] === 'error' ? 'danger' : $flash['type']) ?>"><?= e($flash['message']) ?></div>
      <?php endif; ?>

      <?php if ($error): ?>
        <div class="alert alert-danger" role="alert"><?= e($error) ?></div>
      <?php endif; ?>

      <form method="POST" action="<?= e($loginPortal['form_action']) ?>" novalidate>
        <?= csrf_field() ?>
        <div class="form-group">
          <label class="form-label" for="identifier">Email or Institutional ID</label>
          <input class="form-control" type="text" id="identifier" name="identifier"
                 value="<?= e($rememberedId) ?>" placeholder="<?= e($loginPortal['identifier_placeholder']) ?>" required autocomplete="username">
        </div>

        <div class="form-group">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.35rem;">
            <label class="form-label" for="loginPassword" style="margin:0;">Password</label>
            <a href="<?= e(url('forgot-password.php')) ?>" style="font-size:0.82rem;">Forgot password?</a>
          </div>
          <div class="password-wrap">
            <input class="form-control" type="password" id="loginPassword" name="password"
                   placeholder="Enter your password" required autocomplete="current-password">
            <button type="button" class="password-toggle" data-toggle-password="loginPassword" aria-label="Show password">
              <i data-lucide="eye" style="width:18px;height:18px;"></i>
            </button>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.15rem;">
          <label style="display:inline-flex;align-items:center;gap:0.45rem;font-size:0.86rem;color:var(--vc-muted);cursor:pointer;">
            <input type="checkbox" name="remember_me" value="1" <?= $rememberedId !== '' ? 'checked' : '' ?>>
            Remember my ID
          </label>
        </div>

        <button type="submit" class="btn btn-primary btn-block btn-lg">Sign In</button>
      </form>

      <?php if ($biometricEnabled): ?>
        <div style="margin-top:0.85rem;">
          <button type="button" id="webauthnLoginBtn" class="btn btn-outline btn-block">
            <i data-lucide="fingerprint"></i>
            <span>Sign in with Registered Passkey</span>
          </button>
        </div>
      <?php endif; ?>

      <?php if ($expectedRole === null || $expectedRole === 'voter'): ?>
        <p style="text-align:center;margin:1.15rem 0 0;font-size:0.88rem;color:var(--vc-muted);">
          New eligible voter? <a href="<?= e(url('register.php')) ?>" style="font-weight:600;">Create voter account</a>
        </p>
      <?php endif; ?>

      <?php if (APP_ENV === 'local'): ?>
        <div class="demo-login-box">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:0.8rem;font-weight:700;color:var(--vc-navy);">One-Click Demo Login</span>
            <span style="font-size:0.72rem;color:var(--vc-muted);">Local Evaluation Mode</span>
          </div>
          <div class="demo-grid">
            <?php foreach ($visibleDemos as $dKey => $dInfo): ?>
              <form method="POST" action="<?= e($loginPortal['form_action']) ?>" style="margin:0;">
                <?= csrf_field() ?>
                <input type="hidden" name="demo_login" value="<?= e($dKey) ?>">
                <button type="submit" class="btn btn-outline demo-btn" title="<?= e($dInfo['identifier'] . ' / ' . $dInfo['password']) ?>">
                  <span><?= e($dInfo['label']) ?></span>
                  <span class="badge badge-info" style="font-size:0.68rem;"><?= e($dInfo['badge']) ?></span>
                </button>
              </form>
            <?php endforeach; ?>
          </div>
        </div>
      <?php endif; ?>
    </div>
  </section>
</div>
<script src="<?= e(url('assets/js/app.js')) ?>"></script>
</body>
</html>
