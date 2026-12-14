<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['election_officer']);
$pageTitle = 'Assigned Elections';
$activeNav = 'elections';
$uid = (int)$currentUser['id'];

$stmt = $pdo->prepare("
    SELECT e.*, eo.can_pause_election,
           (SELECT COUNT(*) FROM election_candidates ec WHERE ec.election_id = e.id AND ec.status = 'active') AS cand_count
    FROM election_officers eo
    INNER JOIN elections e ON e.id = eo.election_id
    WHERE eo.officer_user_id = ? AND e.status <> 'archived'
    ORDER BY e.start_at DESC
");
$stmt->execute([$uid]);
$elections = $stmt->fetchAll();

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Assigned Elections</h1>
    <p class="card-subtitle">Manage permitted operations for elections assigned to your commission profile.</p>
  </div>
</div>

<div class="card">
  <div class="table-responsive">
    <table class="table" data-searchable>
      <thead><tr><th>Election</th><th>Schedule</th><th>Candidates</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>
        <?php foreach ($elections as $el): $eid = (int)$el['id']; ?>
          <tr>
            <td><strong><?= e($el['title']) ?></strong><br><small style="color:var(--vc-muted);"><?= e($el['election_code']) ?></small></td>
            <td style="font-size:0.82rem;"><?= e(format_datetime($el['start_at'])) ?> – <?= e(format_datetime($el['end_at'])) ?></td>
            <td><?= (int)$el['cand_count'] ?></td>
            <td><span class="badge <?= status_badge_class($el['status']) ?>"><?= e($el['status']) ?></span></td>
            <td style="display:flex;gap:0.4rem;">
              <a href="<?= e(url('officer/monitoring.php?election_id=' . $eid)) ?>" class="btn btn-outline btn-sm">Monitor</a>
              <?php if ((int)$el['can_pause_election'] === 1 && $el['status'] === 'active'): ?>
                <button type="button" class="btn btn-outline btn-sm off-act-btn" data-id="<?= $eid ?>" data-action="pause">Pause</button>
              <?php elseif ((int)$el['can_pause_election'] === 1 && $el['status'] === 'paused'): ?>
                <button type="button" class="btn btn-success btn-sm off-act-btn" data-id="<?= $eid ?>" data-action="resume">Resume</button>
              <?php endif; ?>
            </td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
</div>

<script>
document.querySelectorAll('.off-act-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    try {
      const res = await VoteChain.apiFetch('<?= e(url('api/elections.php')) ?>', {
        method: 'POST',
        body: JSON.stringify({ election_id: Number(btn.dataset.id), action: btn.dataset.action })
      });
      VoteChain.showToast(res.message, 'success');
      setTimeout(() => location.reload(), 600);
    } catch (err) {
      VoteChain.showToast(err.message, 'error');
    }
  });
});
</script>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
