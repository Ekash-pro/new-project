<?php
/**
 * VoteChain Shared Authenticated Dashboard Header & Shell Start
 * Expects: $pageTitle, $activeNav, $currentUser, $pdo
 */
declare(strict_types=1);

$pageTitle = $pageTitle ?? 'Dashboard';
$activeNav = $activeNav ?? 'dashboard';
$flash = get_flash();

$unreadNotifCount = 0;
if (isset($currentUser['id'])) {
    $nStmt = $pdo->prepare('SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0');
    $nStmt->execute([(int)$currentUser['id']]);
    $unreadNotifCount = (int)$nStmt->fetchColumn();
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <?= csrf_meta() ?>
  <title><?= e($pageTitle) ?> — <?= e(APP_NAME) ?></title>
  <link rel="icon" type="image/svg+xml" href="<?= e(url('assets/images/favicon.svg')) ?>">
  <link rel="stylesheet" href="<?= e(url('assets/css/style.css')) ?>">
  <link rel="stylesheet" href="<?= e(url('assets/css/dashboard.css')) ?>">
  <script src="https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js" defer></script>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js" defer></script>
</head>
<body>
<a class="skip-link" href="#mainContent">Skip to content</a>
<div class="app-shell">
  <?php include __DIR__ . '/sidebar.php'; ?>
  <div class="main-area">
    <header class="topbar">
      <div class="topbar-left">
        <button class="sidebar-toggle-btn" id="sidebarToggle" type="button" aria-label="Toggle navigation menu">
          <i data-lucide="menu"></i>
        </button>
        <div class="topbar-search">
          <i data-lucide="search"></i>
          <input type="search" id="topbarSearchInput" placeholder="Filter records on this page..." aria-label="Search current page">
        </div>
      </div>

      <div class="topbar-right">
        <span class="topbar-date"><?= e(date('D, M j, Y')) ?></span>
        <?php
          $notifHref = match ($currentUser['role_slug']) {
              'admin' => url('admin/notifications.php'),
              'election_officer' => url('officer/notifications.php'),
              'candidate' => url('candidate/notifications.php'),
              default => url('voter/notifications.php'),
          };
          $profileHref = match ($currentUser['role_slug']) {
              'admin' => url('admin/profile.php'),
              'election_officer' => url('officer/profile.php'),
              'candidate' => url('candidate/profile.php'),
              default => url('voter/profile.php'),
          };
        ?>
        <a href="<?= e($notifHref) ?>" class="notif-btn" aria-label="Notifications">
          <i data-lucide="bell" style="width:18px;height:18px;"></i>
          <?php if ($unreadNotifCount > 0): ?>
            <span class="notif-count" id="topbarNotifCount"><?= $unreadNotifCount ?></span>
          <?php endif; ?>
        </a>

        <a href="<?= e($profileHref) ?>" class="user-chip" title="Account Profile">
          <span class="avatar-circle">
            <?php if (!empty($currentUser['avatar_path'])): ?>
              <img src="<?= e(url($currentUser['avatar_path'])) ?>" alt="<?= e($currentUser['full_name']) ?>">
            <?php else: ?>
              <?= e(strtoupper(substr($currentUser['full_name'], 0, 1))) ?>
            <?php endif; ?>
          </span>
          <span class="user-chip-text" style="line-height:1.2;">
            <strong style="display:block;font-size:0.82rem;"><?= e($currentUser['full_name']) ?></strong>
            <small style="color:var(--vc-muted);font-size:0.72rem;"><?= e($currentUser['role_name']) ?></small>
          </span>
        </a>
      </div>
    </header>

    <main class="page-content" id="mainContent">
      <?php if ($flash): ?>
        <div class="alert alert-<?= e($flash['type'] === 'error' ? 'danger' : $flash['type']) ?>" role="alert">
          <i data-lucide="<?= $flash['type'] === 'success' ? 'check-circle-2' : ($flash['type'] === 'warning' ? 'alert-triangle' : 'info') ?>" style="width:18px;height:18px;flex-shrink:0;"></i>
          <div><?= e($flash['message']) ?></div>
        </div>
      <?php endif; ?>
