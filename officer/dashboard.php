<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['election_officer']);
$pageTitle = 'Officer Overview';
$activeNav = 'dashboard';
$uid = (int)$currentUser['id'];

$stmt = $pdo->prepare("
    SELECT e.*, eo.can_manage_voters, eo.can_pause_election,
           (SELECT COUNT(*) FROM election_voter_eligibility eve WHERE eve.election_id = e.id AND eve.is_eligible = 1) AS eligible_count,
           (SELECT COUNT(*) FROM voter_participation vp WHERE vp.election_id = e.id) AS part_count
    FROM election_officers eo
    INNER JOIN elections e ON e.id = eo.election_id
    WHERE eo.officer_user_id = ? AND e.status <> 'archived'
    ORDER BY FIELD(e.status, 'active', 'paused', 'scheduled', 'completed', 'draft'), e.end_at ASC
");
$stmt->execute([$uid]);
$assigned = $stmt->fetchAll();

$pendingVoters = (int)$pdo->query("SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.slug = 'voter' AND (u.account_status = 'pending' OR u.verification_status = 'unverified')")->fetchColumn();
$activeCount = count(array_filter($assigned, fn($e) => $e['status'] === 'active'));

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Election Officer Dashboard</h1>
    <p class="card-subtitle">Monitor assigned elections, verify voter eligibility, and supervise live turnout.</p>
  </div>
  <div style="display:flex;gap:0.65rem;">
    <a href="<?= e(url('officer/voters.php')) ?>" class="btn btn-outline">Verify Voters</a>
    <a href="<?= e(url('officer/monitoring.php')) ?>" class="btn btn-primary">Live Monitoring</a>
  </div>
</div>

<div class="stats-grid">
  <div class="stat-card"><div class="stat-label">Assigned Elections</div><div class="stat-value"><?= count($assigned) ?></div></div>
  <div class="stat-card"><div class="stat-label">Active Now</div><div class="stat-value" style="color:var(--vc-success);"><?= $activeCount ?></div></div>
  <div class="stat-card"><div class="stat-label">Voters Awaiting Verification</div><div class="stat-value" style="color:var(--vc-warning);"><?= $pendingVoters ?></div></div>
</div>

<div class="card">
  <h2 class="card-title" style="margin-bottom:1rem;">Assigned Elections</h2>
  <?php if (empty($assigned)): ?>
    <p style="color:var(--vc-muted);">No elections have been assigned to you yet.</p>
  <?php else: ?>
    <div class="table-responsive">
      <table class="table">
        <thead><tr><th>Election</th><th>Schedule</th><th>Turnout</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          <?php foreach ($assigned as $el):
            $elig = (int)$el['eligible_count'];
            $part = (int)$el['part_count'];
            $pct = $elig > 0 ? round(($part / $elig) * 100, 1) : 0;
          ?>
            <tr>
              <td><strong><?= e($el['title']) ?></strong><br><small style="color:var(--vc-muted);"><?= e($el['election_code']) ?></small></td>
              <td style="font-size:0.82rem;"><?= e(format_datetime($el['start_at'], 'M j, g:i A')) ?> – <?= e(format_datetime($el['end_at'], 'M j, g:i A')) ?></td>
              <td><?= $part ?> / <?= $elig ?> (<?= $pct ?>%)</td>
              <td><span class="badge <?= status_badge_class($el['status']) ?>"><?= e($el['status']) ?></span></td>
              <td><a href="<?= e(url('officer/monitoring.php?election_id=' . (int)$el['id'])) ?>" class="btn btn-outline btn-sm">Monitor</a></td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  <?php endif; ?>
</div>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
