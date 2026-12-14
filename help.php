<?php
require_once __DIR__ . '/includes/bootstrap.php';

$currentUser = current_user($pdo);
$supportEmail = get_setting($pdo, 'support_email', 'elections@votechain.edu');
$institution = get_setting($pdo, 'institution_name', 'VoteChain Institution');

if ($currentUser) {
    $pageTitle = 'Help & Support';
    $activeNav = 'help';
    include __DIR__ . '/includes/header.php';
} else {
    ?><!DOCTYPE html>
    <html lang="en"><head>
      <meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Help &amp; Support — VoteChain</title>
      <link rel="icon" type="image/svg+xml" href="<?= e(url('assets/images/favicon.svg')) ?>">
      <link rel="stylesheet" href="<?= e(url('assets/css/style.css')) ?>">
    </head><body>
    <header class="landing-nav"><div class="container landing-nav-inner">
      <a href="<?= e(url('index.php')) ?>" class="brand"><img src="<?= e(url('assets/images/logo.svg')) ?>" alt="VoteChain"><span>VoteChain</span></a>
      <div class="nav-actions"><a href="<?= e(url('login.php')) ?>" class="btn btn-primary">Sign In</a></div>
    </div></header>
    <main class="container" style="padding:2.5rem 1.25rem;"><?php
}
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Help &amp; Support Center</h1>
    <p class="card-subtitle">Guides, troubleshooting, and governance policies for <?= e($institution) ?>.</p>
  </div>
  <a href="mailto:<?= e($supportEmail) ?>" class="btn btn-primary">Contact Election Helpdesk</a>
</div>

<div class="grid-3" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:1.25rem;margin-bottom:1.5rem;">
  <div class="card">
    <h3 class="card-title">1. Voter Eligibility</h3>
    <p style="color:var(--vc-muted);font-size:0.9rem;">Accounts must be verified and marked eligible for an election before the ballot opens. Contact your Election Officer if an eligible election is missing.</p>
  </div>
  <div class="card">
    <h3 class="card-title">2. Ballot Privacy</h3>
    <p style="color:var(--vc-muted);font-size:0.9rem;">Receipts confirm only participation. Candidate selections are written into anonymous ballot tables without any link to your User ID.</p>
  </div>
  <div class="card">
    <h3 class="card-title">3. Results Release</h3>
    <p style="color:var(--vc-muted);font-size:0.9rem;">Results are published strictly according to each election's configured policy (after close, scheduled release, or manual officer/admin release).</p>
  </div>
</div>

<div class="card">
  <h2 class="card-title" style="margin-bottom:0.75rem;">Support Channels</h2>
  <p style="color:var(--vc-muted);margin:0;">
    Official Helpdesk Email: <strong><?= e($supportEmail) ?></strong><br>
    Session Security Policy: Idle sessions expire automatically after <strong><?= e(get_setting($pdo, 'session_timeout_minutes', '45')) ?> minutes</strong>.
  </p>
</div>
<?php
if ($currentUser) {
    include __DIR__ . '/includes/footer.php';
} else {
    echo '</main></body></html>';
}
