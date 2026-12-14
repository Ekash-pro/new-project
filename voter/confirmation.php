<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['voter']);

$electionId = (int)($_GET['election_id'] ?? 0);
$uid = (int)$currentUser['id'];

$stmt = $pdo->prepare("
    SELECT vp.receipt_code, vp.participated_at, e.title, e.election_code, e.results_published
    FROM voter_participation vp
    INNER JOIN elections e ON e.id = vp.election_id
    WHERE vp.election_id = ? AND vp.user_id = ?
    LIMIT 1
");
$stmt->execute([$electionId, $uid]);
$receipt = $stmt->fetch();

if (!$receipt) {
    set_flash('warning', 'No voting receipt found for that election.');
    redirect('voter/elections.php');
}

$pageTitle = 'Voting Confirmation Receipt';
$activeNav = 'elections';
include dirname(__DIR__) . '/includes/header.php';
?>
<div class="card" style="max-width:620px;margin:2rem auto;text-align:center;padding:2.5rem;">
  <div class="icon-box" style="margin:0 auto 1.25rem;width:64px;height:64px;background:var(--vc-success-soft);color:var(--vc-success);">
    <i data-lucide="check-circle-2" style="width:34px;height:34px;"></i>
  </div>
  <span class="badge badge-success" style="margin-bottom:0.75rem;">Participation Confirmed</span>
  <h1 style="margin-bottom:0.5rem;">Your Vote Has Been Recorded</h1>
  <p style="color:var(--vc-muted);margin-bottom:1.5rem;">
    Thank you for participating in <strong><?= e($receipt['title']) ?></strong> (<?= e($receipt['election_code']) ?>).
    To protect ballot secrecy, this receipt verifies participation without revealing your candidate choices.
  </p>

  <div style="background:var(--vc-bg);border:1px solid var(--vc-border);border-radius:14px;padding:1.25rem;text-align:left;margin-bottom:1.5rem;display:grid;gap:0.6rem;font-size:0.9rem;">
    <div style="display:flex;justify-content:space-between;">
      <span style="color:var(--vc-muted);">Receipt Code</span>
      <code style="font-weight:700;color:var(--vc-navy);"><?= e($receipt['receipt_code']) ?></code>
    </div>
    <div style="display:flex;justify-content:space-between;">
      <span style="color:var(--vc-muted);">Voter ID</span>
      <strong><?= e($currentUser['user_code']) ?></strong>
    </div>
    <div style="display:flex;justify-content:space-between;">
      <span style="color:var(--vc-muted);">Timestamp</span>
      <strong><?= e(format_datetime($receipt['participated_at'])) ?></strong>
    </div>
  </div>

  <div class="no-print" style="display:flex;gap:0.75rem;justify-content:center;flex-wrap:wrap;">
    <button type="button" class="btn btn-outline" onclick="window.print()">Print Receipt</button>
    <?php if ((int)$receipt['results_published'] === 1): ?>
      <a href="<?= e(url('voter/results.php?election_id=' . $electionId)) ?>" class="btn btn-primary">View Results</a>
    <?php endif; ?>
    <a href="<?= e(url('voter/dashboard.php')) ?>" class="btn btn-navy">Back to Dashboard</a>
  </div>
</div>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
