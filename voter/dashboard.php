<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['voter']);

$pageTitle = 'Voter Overview';
$activeNav = 'dashboard';
$uid = (int)$currentUser['id'];

$eligibleElections = $pdo->prepare("
    SELECT e.*,
           vp.receipt_code, vp.participated_at,
           (SELECT COUNT(*) FROM election_candidates ec WHERE ec.election_id = e.id AND ec.status = 'active') AS cand_count
    FROM election_voter_eligibility eve
    INNER JOIN elections e ON e.id = eve.election_id
    LEFT JOIN voter_participation vp ON vp.election_id = e.id AND vp.user_id = eve.user_id
    WHERE eve.user_id = ? AND eve.is_eligible = 1 AND e.status <> 'archived'
    ORDER BY FIELD(e.status, 'active', 'scheduled', 'paused', 'completed', 'draft'), e.end_at ASC
");
$eligibleElections->execute([$uid]);
$elections = $eligibleElections->fetchAll();

$activePending = array_filter($elections, fn($el) => $el['status'] === 'active' && empty($el['receipt_code']));
$votedCount = count(array_filter($elections, fn($el) => !empty($el['receipt_code'])));
$publishedCount = count(array_filter($elections, fn($el) => (int)$el['results_published'] === 1));

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Welcome, <?= e($currentUser['full_name']) ?></h1>
    <p class="card-subtitle">Voter ID: <code><?= e($currentUser['user_code']) ?></code> &middot; <?= e($currentUser['department_name'] ?? 'General') ?></p>
  </div>
  <a href="<?= e(url('voter/elections.php')) ?>" class="btn btn-primary">
    <i data-lucide="vote"></i> View Eligible Elections
  </a>
</div>

<div class="stats-grid">
  <div class="stat-card">
    <div class="stat-label">Eligible Elections</div>
    <div class="stat-value"><?= count($elections) ?></div>
    <div class="stat-meta">Assigned to your voter profile</div>
  </div>
  <div class="stat-card">
    <div class="stat-label">Action Required</div>
    <div class="stat-value" style="color:var(--vc-indigo);"><?= count($activePending) ?></div>
    <div class="stat-meta">Active ballots awaiting your vote</div>
  </div>
  <div class="stat-card">
    <div class="stat-label">Ballots Cast</div>
    <div class="stat-value" style="color:var(--vc-success);"><?= $votedCount ?></div>
    <div class="stat-meta">Verified participation receipts</div>
  </div>
  <div class="stat-card">
    <div class="stat-label">Published Results</div>
    <div class="stat-value"><?= $publishedCount ?></div>
    <div class="stat-meta">Available to inspect</div>
  </div>
</div>

<div class="card">
  <div class="card-header">
    <h2 class="card-title">Your Elections</h2>
    <a href="<?= e(url('voter/results.php')) ?>" class="btn btn-outline btn-sm">Results Portal</a>
  </div>

  <?php if (empty($elections)): ?>
    <div class="empty-state">
      <div class="icon-box"><i data-lucide="inbox"></i></div>
      <h3>No Elections Assigned Yet</h3>
      <p>You will see eligible elections here once published by your institution.</p>
    </div>
  <?php else: ?>
    <div style="display:grid;gap:0.9rem;">
      <?php foreach ($elections as $el): ?>
        <div style="padding:1.1rem;border:1px solid var(--vc-border);border-radius:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
          <div>
            <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.25rem;">
              <span class="badge <?= status_badge_class($el['status']) ?>"><?= e($el['status']) ?></span>
              <?php if (!empty($el['receipt_code'])): ?>
                <span class="badge badge-success">Voted</span>
              <?php endif; ?>
              <small style="color:var(--vc-muted);"><?= e($el['election_code']) ?></small>
            </div>
            <strong style="font-size:1.05rem;color:var(--vc-navy);"><?= e($el['title']) ?></strong>
            <div style="font-size:0.84rem;color:var(--vc-muted);">
              Window: <?= e(format_datetime($el['start_at'], 'M j, g:i A')) ?> – <?= e(format_datetime($el['end_at'], 'M j, g:i A')) ?> &middot; <?= (int)$el['cand_count'] ?> candidate(s)
            </div>
          </div>
          <div>
            <?php if (!empty($el['receipt_code'])): ?>
              <a href="<?= e(url('voter/confirmation.php?election_id=' . (int)$el['id'])) ?>" class="btn btn-outline btn-sm">View Receipt</a>
            <?php elseif ($el['status'] === 'active'): ?>
              <a href="<?= e(url('voter/ballot.php?election_id=' . (int)$el['id'])) ?>" class="btn btn-primary">Open Ballot</a>
            <?php elseif ((int)$el['results_published'] === 1): ?>
              <a href="<?= e(url('voter/results.php?election_id=' . (int)$el['id'])) ?>" class="btn btn-outline btn-sm">View Results</a>
            <?php else: ?>
              <span class="btn btn-outline btn-sm" style="opacity:0.65;cursor:default;">Not Open</span>
            <?php endif; ?>
          </div>
        </div>
      <?php endforeach; ?>
    </div>
  <?php endif; ?>
</div>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
