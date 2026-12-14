<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['candidate']);
$pageTitle = 'Candidate Overview';
$activeNav = 'dashboard';
$uid = (int)$currentUser['id'];

$cpStmt = $pdo->prepare("
    SELECT cp.*, d.name AS dept_name
    FROM candidate_profiles cp
    LEFT JOIN departments d ON d.id = cp.department_id
    WHERE cp.user_id = ?
    LIMIT 1
");
$cpStmt->execute([$uid]);
$candidate = $cpStmt->fetch();

$assignedElections = [];
if ($candidate) {
    $eStmt = $pdo->prepare("
        SELECT e.*, ec.position_label, ec.status AS ballot_status
        FROM election_candidates ec
        INNER JOIN elections e ON e.id = ec.election_id
        WHERE ec.candidate_id = ? AND e.status <> 'archived'
        ORDER BY e.start_at DESC
    ");
    $eStmt->execute([(int)$candidate['id']]);
    $assignedElections = $eStmt->fetchAll();
}

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Candidate Portal</h1>
    <p class="card-subtitle">Manage your official biography, manifesto, and assigned elections.</p>
  </div>
  <a href="<?= e(url('candidate/profile.php')) ?>" class="btn btn-primary">Edit Candidate Profile</a>
</div>

<?php if (!$candidate): ?>
  <div class="card empty-state">
    <h3>Candidate Profile Pending Linkage</h3>
    <p>Contact an administrator to link your user account to a candidate nomination.</p>
  </div>
<?php else: ?>
  <div class="stats-grid">
    <div class="stat-card">
      <div class="stat-label">Approval Status</div>
      <div class="stat-value" style="font-size:1.35rem;"><span class="badge <?= status_badge_class($candidate['approval_status']) ?>"><?= e($candidate['approval_status']) ?></span></div>
      <div class="stat-meta">Candidate ID: <code><?= e($candidate['candidate_code']) ?></code></div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Nominated Position</div>
      <div class="stat-value" style="font-size:1.15rem;"><?= e($candidate['position_title']) ?></div>
      <div class="stat-meta"><?= e($candidate['dept_name'] ?? 'General') ?></div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Assigned Elections</div>
      <div class="stat-value"><?= count($assignedElections) ?></div>
      <div class="stat-meta">Active, scheduled &amp; historical</div>
    </div>
  </div>

  <div class="card">
    <h2 class="card-title" style="margin-bottom:1rem;">Assigned Elections</h2>
    <?php if (empty($assignedElections)): ?>
      <p style="color:var(--vc-muted);">You are not assigned to any elections yet.</p>
    <?php else: ?>
      <div class="table-responsive">
        <table class="table">
          <thead><tr><th>Election</th><th>Position</th><th>Schedule</th><th>Status</th><th>Results</th></tr></thead>
          <tbody>
            <?php foreach ($assignedElections as $el): ?>
              <tr>
                <td><strong><?= e($el['title']) ?></strong><br><small style="color:var(--vc-muted);"><?= e($el['election_code']) ?></small></td>
                <td><?= e($el['position_label'] ?: $candidate['position_title']) ?></td>
                <td style="font-size:0.82rem;"><?= e(format_datetime($el['start_at'], 'M j, Y')) ?> – <?= e(format_datetime($el['end_at'], 'M j, Y')) ?></td>
                <td><span class="badge <?= status_badge_class($el['status']) ?>"><?= e($el['status']) ?></span></td>
                <td>
                  <?php if ((int)$el['results_published'] === 1): ?>
                    <a href="<?= e(url('candidate/results.php?election_id=' . (int)$el['id'])) ?>" class="btn btn-outline btn-sm">View Results</a>
                  <?php else: ?>
                    <span style="color:var(--vc-muted);font-size:0.82rem;">Pending</span>
                  <?php endif; ?>
                </td>
              </tr>
            <?php endforeach; ?>
          </tbody>
        </table>
      </div>
    <?php endif; ?>
  </div>
<?php endif; ?>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
