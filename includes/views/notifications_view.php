<?php
/**
 * Shared Role-Aware Notifications Center
 */
declare(strict_types=1);

$uid = (int)$currentUser['id'];
$typeFilter = trim((string)($_GET['type'] ?? ''));

$sql = 'SELECT * FROM notifications WHERE user_id = ?';
$params = [$uid];
if ($typeFilter !== '') {
    $sql .= ' AND type = ?';
    $params[] = $typeFilter;
}
$sql .= ' ORDER BY created_at DESC LIMIT 100';
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$items = $stmt->fetchAll();
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Notifications Center</h1>
    <p class="card-subtitle">Election status updates, alerts, and official announcements.</p>
  </div>
  <button type="button" class="btn btn-outline" id="markAllReadBtn">
    <i data-lucide="check-check"></i> Mark All Read
  </button>
</div>

<div class="card" style="margin-bottom:1.25rem;padding:0.9rem 1.25rem;">
  <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
    <?php foreach ([
        '' => 'All',
        'election_started' => 'Election Started',
        'election_ending_soon' => 'Ending Soon',
        'low_turnout' => 'Low Turnout',
        'results_published' => 'Results Published',
        'candidate_approved' => 'Candidate Updates',
    ] as $k => $lbl): ?>
      <a href="?type=<?= e($k) ?>" class="btn btn-sm <?= $typeFilter === $k ? 'btn-primary' : 'btn-outline' ?>"><?= e($lbl) ?></a>
    <?php endforeach; ?>
  </div>
</div>

<div class="card">
  <?php if (empty($items)): ?>
    <div class="empty-state">
      <div class="icon-box"><i data-lucide="bell-off"></i></div>
      <h3>You're all caught up</h3>
      <p>No notifications match this filter.</p>
    </div>
  <?php else: ?>
    <div style="display:grid;gap:0.75rem;">
      <?php foreach ($items as $n): ?>
        <div class="notif-row" style="padding:1rem;border:1px solid var(--vc-border);border-radius:12px;background:<?= (int)$n['is_read'] === 0 ? '#F8FAFF' : '#FFFFFF' ?>;display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;">
          <div>
            <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.25rem;">
              <span class="badge <?= status_badge_class($n['severity']) ?>"><?= e(str_replace('_', ' ', $n['type'])) ?></span>
              <?php if ((int)$n['is_read'] === 0): ?>
                <span class="badge badge-info">Unread</span>
              <?php endif; ?>
              <small style="color:var(--vc-muted);"><?= e(format_datetime($n['created_at'])) ?></small>
            </div>
            <strong style="display:block;color:var(--vc-navy);"><?= e($n['title']) ?></strong>
            <p style="margin:0.25rem 0 0;color:var(--vc-muted);font-size:0.9rem;"><?= e($n['message']) ?></p>
          </div>
          <?php if ((int)$n['is_read'] === 0): ?>
            <button type="button" class="btn btn-outline btn-sm mark-read-btn" data-id="<?= (int)$n['id'] ?>">Mark Read</button>
          <?php endif; ?>
        </div>
      <?php endforeach; ?>
    </div>
  <?php endif; ?>
</div>

<script>
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('markAllReadBtn')?.addEventListener('click', async () => {
    try {
      const res = await VoteChain.apiFetch('<?= e(url('api/notifications.php')) ?>', {
        method: 'POST',
        body: JSON.stringify({ action: 'mark_all_read' })
      });
      VoteChain.showToast(res.message, 'success');
      setTimeout(() => location.reload(), 500);
    } catch (err) {
      VoteChain.showToast(err.message, 'error');
    }
  });

  document.querySelectorAll('.mark-read-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      try {
        await VoteChain.apiFetch('<?= e(url('api/notifications.php')) ?>', {
          method: 'POST',
          body: JSON.stringify({ action: 'mark_read', notification_id: Number(btn.dataset.id) })
        });
        location.reload();
      } catch (err) {
        VoteChain.showToast(err.message, 'error');
      }
    });
  });
});
</script>
