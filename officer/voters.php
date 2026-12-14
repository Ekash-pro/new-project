<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['election_officer']);
$pageTitle = 'Voter Eligibility Verification';
$activeNav = 'voters';

$voters = $pdo->query("
    SELECT u.id, u.user_code, u.full_name, u.email, u.class_group, u.account_status, u.verification_status,
           d.name AS department_name, vp.eligibility_status
    FROM users u
    INNER JOIN roles r ON r.id = u.role_id
    LEFT JOIN departments d ON d.id = u.department_id
    LEFT JOIN voter_profiles vp ON vp.user_id = u.id
    WHERE r.slug = 'voter'
    ORDER BY u.verification_status DESC, u.created_at DESC
")->fetchAll();

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Voter Eligibility Verification</h1>
    <p class="card-subtitle">Verify institutional voters and manage eligibility status.</p>
  </div>
</div>

<div class="card">
  <div class="table-responsive">
    <table class="table" data-searchable>
      <thead><tr><th>Voter ID</th><th>Full Name</th><th>Department / Class</th><th>Verification</th><th>Eligibility</th><th>Action</th></tr></thead>
      <tbody>
        <?php foreach ($voters as $v): $vid = (int)$v['id']; ?>
          <tr>
            <td><code><?= e($v['user_code']) ?></code></td>
            <td><strong><?= e($v['full_name']) ?></strong><br><small style="color:var(--vc-muted);"><?= e($v['email']) ?></small></td>
            <td><?= e($v['department_name'] ?? '—') ?> &middot; <?= e($v['class_group'] ?? '—') ?></td>
            <td><span class="badge <?= status_badge_class($v['verification_status']) ?>"><?= e($v['verification_status']) ?></span></td>
            <td><span class="badge <?= status_badge_class($v['eligibility_status'] ?? 'pending_review') ?>"><?= e($v['eligibility_status'] ?? 'pending_review') ?></span></td>
            <td>
              <?php if ($v['verification_status'] !== 'verified'): ?>
                <button type="button" class="btn btn-success btn-sm ov-btn" data-id="<?= $vid ?>" data-action="verify_and_activate">Verify</button>
              <?php else: ?>
                <button type="button" class="btn btn-outline btn-sm ov-btn" data-id="<?= $vid ?>" data-action="toggle_eligibility">
                  <?= ($v['eligibility_status'] ?? 'eligible') === 'eligible' ? 'Mark Ineligible' : 'Mark Eligible' ?>
                </button>
              <?php endif; ?>
            </td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
</div>

<script>
document.querySelectorAll('.ov-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    try {
      const res = await VoteChain.apiFetch('<?= e(url('api/voters.php')) ?>', {
        method: 'POST',
        body: JSON.stringify({ user_id: Number(btn.dataset.id), action: btn.dataset.action })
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
