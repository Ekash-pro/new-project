<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['candidate']);
$pageTitle = 'My Assigned Elections';
$activeNav = 'elections';
$uid = (int)$currentUser['id'];

$stmt = $pdo->prepare("
    SELECT e.*, ec.position_label, cp.position_title
    FROM candidate_profiles cp
    INNER JOIN election_candidates ec ON ec.candidate_id = cp.id
    INNER JOIN elections e ON e.id = ec.election_id
    WHERE cp.user_id = ? AND e.status <> 'archived'
    ORDER BY e.start_at DESC
");
$stmt->execute([$uid]);
$elections = $stmt->fetchAll();

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Assigned Elections</h1>
    <p class="card-subtitle">Schedule and status for elections featuring your candidacy.</p>
  </div>
</div>

<div class="candidates-grid">
  <?php foreach ($elections as $el): ?>
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">
        <small style="color:var(--vc-muted);"><?= e($el['election_code']) ?></small>
        <span class="badge <?= status_badge_class($el['status']) ?>"><?= e($el['status']) ?></span>
      </div>
      <h3><?= e($el['title']) ?></h3>
      <p style="color:var(--vc-muted);font-size:0.86rem;"><?= e($el['description'] ?: '') ?></p>
      <div style="font-size:0.82rem;color:var(--vc-muted);">
        Position: <strong><?= e($el['position_label'] ?: $el['position_title']) ?></strong><br>
        Window: <?= e(format_datetime($el['start_at'])) ?> – <?= e(format_datetime($el['end_at'])) ?>
      </div>
      <?php if ((int)$el['results_published'] === 1): ?>
        <a href="<?= e(url('candidate/results.php?election_id=' . (int)$el['id'])) ?>" class="btn btn-primary btn-sm" style="margin-top:0.85rem;">View Published Results</a>
      <?php endif; ?>
    </div>
  <?php endforeach; ?>
</div>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
