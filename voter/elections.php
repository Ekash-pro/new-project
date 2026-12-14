<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['voter']);
$pageTitle = 'Eligible Elections';
$activeNav = 'elections';
$uid = (int)$currentUser['id'];

$stmt = $pdo->prepare("
    SELECT e.*, vp.receipt_code
    FROM election_voter_eligibility eve
    INNER JOIN elections e ON e.id = eve.election_id
    LEFT JOIN voter_participation vp ON vp.election_id = e.id AND vp.user_id = eve.user_id
    WHERE eve.user_id = ? AND eve.is_eligible = 1 AND e.status <> 'archived'
    ORDER BY FIELD(e.status, 'active', 'scheduled', 'paused', 'completed', 'draft'), e.start_at DESC
");
$stmt->execute([$uid]);
$elections = $stmt->fetchAll();

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Eligible Elections</h1>
    <p class="card-subtitle">Open an active election to inspect candidate manifestos and cast your secure ballot.</p>
  </div>
</div>

<div class="candidates-grid">
  <?php foreach ($elections as $el): ?>
    <div class="card" style="display:flex;flex-direction:column;gap:0.75rem;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <small style="color:var(--vc-muted);font-weight:600;"><?= e($el['election_code']) ?></small>
        <span class="badge <?= status_badge_class($el['status']) ?>"><?= e($el['status']) ?></span>
      </div>
      <h3 style="margin:0;"><?= e($el['title']) ?></h3>
      <p style="margin:0;color:var(--vc-muted);font-size:0.88rem;"><?= e($el['description'] ?: 'Institutional ballot.') ?></p>
      <div style="font-size:0.8rem;color:var(--vc-muted);">
        <div>Opens: <?= e(format_datetime($el['start_at'])) ?></div>
        <div>Closes: <?= e(format_datetime($el['end_at'])) ?></div>
        <div>Max Selections: <strong><?= (int)$el['max_selections'] ?></strong></div>
      </div>
      <div style="margin-top:auto;padding-top:0.5rem;">
        <?php if (!empty($el['receipt_code'])): ?>
          <a href="<?= e(url('voter/confirmation.php?election_id=' . (int)$el['id'])) ?>" class="btn btn-success btn-block">Ballot Cast — View Receipt</a>
        <?php elseif ($el['status'] === 'active'): ?>
          <a href="<?= e(url('voter/ballot.php?election_id=' . (int)$el['id'])) ?>" class="btn btn-primary btn-block">Proceed to Ballot</a>
        <?php elseif ((int)$el['results_published'] === 1): ?>
          <a href="<?= e(url('voter/results.php?election_id=' . (int)$el['id'])) ?>" class="btn btn-outline btn-block">View Published Results</a>
        <?php else: ?>
          <button type="button" class="btn btn-outline btn-block" disabled>Voting Unavailable</button>
        <?php endif; ?>
      </div>
    </div>
  <?php endforeach; ?>
</div>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
