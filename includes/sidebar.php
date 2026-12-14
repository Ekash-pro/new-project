<?php
/**
 * VoteChain Role-Based Sidebar Navigation
 */
declare(strict_types=1);

$role = $currentUser['role_slug'] ?? 'voter';

$navItems = match ($role) {
    'admin' => [
        ['section' => 'Overview'],
        ['key' => 'dashboard', 'label' => 'Overview', 'icon' => 'layout-dashboard', 'href' => url('admin/dashboard.php')],
        ['key' => 'elections', 'label' => 'Elections', 'icon' => 'vote', 'href' => url('admin/elections.php')],
        ['key' => 'create-election', 'label' => 'Create Election', 'icon' => 'plus-circle', 'href' => url('admin/create-election.php')],
        ['key' => 'monitoring', 'label' => 'Live Monitoring', 'icon' => 'activity', 'href' => url('admin/monitoring.php')],
        ['section' => 'Directory'],
        ['key' => 'voters', 'label' => 'Voters', 'icon' => 'users', 'href' => url('admin/voters.php')],
        ['key' => 'candidates', 'label' => 'Candidates', 'icon' => 'user-check', 'href' => url('admin/candidates.php')],
        ['key' => 'officers', 'label' => 'Election Officers', 'icon' => 'shield', 'href' => url('admin/officers.php')],
        ['section' => 'Intelligence & Governance'],
        ['key' => 'results', 'label' => 'Results', 'icon' => 'award', 'href' => url('admin/results.php')],
        ['key' => 'analytics', 'label' => 'Analytics & Reports', 'icon' => 'bar-chart-3', 'href' => url('admin/analytics.php')],
        ['key' => 'notifications', 'label' => 'Notifications', 'icon' => 'bell', 'href' => url('admin/notifications.php'), 'badge' => $unreadNotifCount ?? 0],
        ['key' => 'audit-logs', 'label' => 'Audit Logs', 'icon' => 'file-search', 'href' => url('admin/audit-logs.php')],
        ['key' => 'settings', 'label' => 'System Settings', 'icon' => 'settings', 'href' => url('admin/settings.php')],
        ['key' => 'profile', 'label' => 'My Profile', 'icon' => 'user-cog', 'href' => url('admin/profile.php')],
    ],
    'election_officer' => [
        ['section' => 'Operations'],
        ['key' => 'dashboard', 'label' => 'Officer Overview', 'icon' => 'layout-dashboard', 'href' => url('officer/dashboard.php')],
        ['key' => 'elections', 'label' => 'Assigned Elections', 'icon' => 'vote', 'href' => url('officer/elections.php')],
        ['key' => 'voters', 'label' => 'Voter Eligibility', 'icon' => 'users', 'href' => url('officer/voters.php')],
        ['key' => 'monitoring', 'label' => 'Live Monitoring', 'icon' => 'activity', 'href' => url('officer/monitoring.php')],
        ['key' => 'results', 'label' => 'Published Results', 'icon' => 'award', 'href' => url('officer/results.php')],
        ['key' => 'notifications', 'label' => 'Notifications', 'icon' => 'bell', 'href' => url('officer/notifications.php'), 'badge' => $unreadNotifCount ?? 0],
        ['key' => 'profile', 'label' => 'My Profile', 'icon' => 'user-cog', 'href' => url('officer/profile.php')],
    ],
    'candidate' => [
        ['section' => 'Candidate Portal'],
        ['key' => 'dashboard', 'label' => 'Candidate Overview', 'icon' => 'layout-dashboard', 'href' => url('candidate/dashboard.php')],
        ['key' => 'elections', 'label' => 'My Elections', 'icon' => 'vote', 'href' => url('candidate/elections.php')],
        ['key' => 'results', 'label' => 'Published Results', 'icon' => 'award', 'href' => url('candidate/results.php')],
        ['key' => 'notifications', 'label' => 'Announcements', 'icon' => 'bell', 'href' => url('candidate/notifications.php'), 'badge' => $unreadNotifCount ?? 0],
        ['key' => 'profile', 'label' => 'Candidate Profile', 'icon' => 'user-cog', 'href' => url('candidate/profile.php')],
    ],
    default => [
        ['section' => 'Voter Portal'],
        ['key' => 'dashboard', 'label' => 'Voter Overview', 'icon' => 'layout-dashboard', 'href' => url('voter/dashboard.php')],
        ['key' => 'elections', 'label' => 'Eligible Elections', 'icon' => 'vote', 'href' => url('voter/elections.php')],
        ['key' => 'results', 'label' => 'Published Results', 'icon' => 'award', 'href' => url('voter/results.php')],
        ['key' => 'notifications', 'label' => 'Notifications', 'icon' => 'bell', 'href' => url('voter/notifications.php'), 'badge' => $unreadNotifCount ?? 0],
        ['key' => 'profile', 'label' => 'My Profile', 'icon' => 'user-cog', 'href' => url('voter/profile.php')],
    ],
};
?>
<div class="sidebar-overlay" id="sidebarOverlay"></div>
<aside class="sidebar" id="appSidebar" aria-label="Main navigation">
  <div class="sidebar-header">
    <a href="<?= e(role_home_url($role)) ?>" class="sidebar-brand">
      <img src="<?= e(url('assets/images/logo.svg')) ?>" alt="VoteChain">
      <span>VoteChain</span>
    </a>
  </div>

  <nav class="sidebar-nav">
    <?php foreach ($navItems as $item): ?>
      <?php if (isset($item['section'])): ?>
        <div class="sidebar-label"><?= e($item['section']) ?></div>
      <?php else: ?>
        <a href="<?= e($item['href']) ?>"
           class="sidebar-link <?= ($activeNav === $item['key']) ? 'active' : '' ?>">
          <i data-lucide="<?= e($item['icon']) ?>"></i>
          <span><?= e($item['label']) ?></span>
          <?php if (!empty($item['badge']) && (int)$item['badge'] > 0): ?>
            <span class="sidebar-badge"><?= (int)$item['badge'] ?></span>
          <?php endif; ?>
        </a>
      <?php endif; ?>
    <?php endforeach; ?>
  </nav>

  <div class="sidebar-footer">
    <a href="<?= e(url('help.php')) ?>" class="sidebar-link <?= ($activeNav === 'help') ? 'active' : '' ?>">
      <i data-lucide="help-circle"></i>
      <span>Help &amp; Support</span>
    </a>
    <a href="<?= e(url('logout.php')) ?>" class="sidebar-link" style="color:#FCA5A5;">
      <i data-lucide="log-out"></i>
      <span>Logout</span>
    </a>
  </div>
</aside>
