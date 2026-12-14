<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['admin']);

$pageTitle = 'Election Management';
$activeNav = 'elections';

// Handle bulk assign eligible voters by department/all
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['form_action'] ?? '') === 'assign_voters') {
    require_csrf();
    $electionId = (int)($_POST['election_id'] ?? 0);
    $deptFilter = (int)($_POST['department_id'] ?? 0);

    $sql = "
        SELECT u.id
        FROM users u
        INNER JOIN roles r ON r.id = u.role_id
        LEFT JOIN voter_profiles vp ON vp.user_id = u.id
        WHERE r.slug = 'voter'
          AND u.account_status = 'active'
          AND u.verification_status = 'verified'
          AND (vp.id IS NULL OR vp.eligibility_status = 'eligible')
    ";
    $params = [];
    if ($deptFilter > 0) {
        $sql .= ' AND u.department_id = ?';
        $params[] = $deptFilter;
    }
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $voterIds = $stmt->fetchAll(PDO::FETCH_COLUMN);

    $ins = $pdo->prepare("
        INSERT INTO election_voter_eligibility (election_id, user_id, is_eligible, assigned_by)
        VALUES (?, ?, 1, ?)
        ON DUPLICATE KEY UPDATE is_eligible = 1, assigned_by = VALUES(assigned_by)
    ");
    foreach ($voterIds as $vid) {
        $ins->execute([$electionId, (int)$vid, (int)$currentUser['id']]);
    }
    log_audit($pdo, (int)$currentUser['id'], 'ELECTION_ELIGIBILITY_BULK_ASSIGNED', 'election', (string)$electionId, 'Assigned ' . count($voterIds) . ' eligible voters', 'success');
    set_flash('success', 'Assigned ' . count($voterIds) . ' verified voter(s) to election.');
    redirect('admin/elections.php');
}

$statusFilter = trim((string)($_GET['status'] ?? ''));
$sql = "
    SELECT e.*, d.name AS dept_name,
           (SELECT COUNT(*) FROM election_candidates ec WHERE ec.election_id = e.id AND ec.status = 'active') AS cand_count,
           (SELECT COUNT(*) FROM election_voter_eligibility eve WHERE eve.election_id = e.id AND eve.is_eligible = 1) AS eligible_count,
           (SELECT COUNT(*) FROM voter_participation vp WHERE vp.election_id = e.id) AS part_count
    FROM elections e
    LEFT JOIN departments d ON d.id = e.eligible_department_id
    WHERE 1=1
";
$params = [];
if ($statusFilter !== '') {
    $sql .= ' AND e.status = ?';
    $params[] = $statusFilter;
}
$sql .= ' ORDER BY e.created_at DESC';
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$elections = $stmt->fetchAll();

$departments = $pdo->query('SELECT id, name FROM departments WHERE is_active = 1 ORDER BY name')->fetchAll();

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Election Management</h1>
    <p class="card-subtitle">Create, schedule, publish, pause, close, duplicate, and audit institutional elections.</p>
  </div>
  <a href="<?= e(url('admin/create-election.php')) ?>" class="btn btn-primary">
    <i data-lucide="plus"></i> New Election
  </a>
</div>

<div class="card" style="margin-bottom:1.25rem;padding:0.9rem 1.25rem;">
  <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
    <span style="font-size:0.84rem;font-weight:600;color:var(--vc-muted);margin-right:0.35rem;">Filter Status:</span>
    <?php foreach (['' => 'All', 'draft' => 'Draft', 'scheduled' => 'Scheduled', 'active' => 'Active', 'paused' => 'Paused', 'completed' => 'Completed', 'archived' => 'Archived'] as $key => $label): ?>
      <a href="<?= e(url('admin/elections.php' . ($key !== '' ? '?status=' . $key : ''))) ?>"
         class="btn btn-sm <?= $statusFilter === $key ? 'btn-primary' : 'btn-outline' ?>">
        <?= e($label) ?>
      </a>
    <?php endforeach; ?>
  </div>
</div>

<div class="card">
  <?php if (empty($elections)): ?>
    <div class="empty-state">
      <div class="icon-box"><i data-lucide="vote"></i></div>
      <h3>No elections match this filter</h3>
      <p>Create a new election or adjust your status filter.</p>
    </div>
  <?php else: ?>
    <div class="table-responsive">
      <table class="table" data-searchable>
        <thead>
          <tr>
            <th>Election</th>
            <th>Schedule Window</th>
            <th>Candidates</th>
            <th>Turnout</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($elections as $el):
            $eid = (int)$el['id'];
            $elig = (int)$el['eligible_count'];
            $part = (int)$el['part_count'];
            $pct = $elig > 0 ? round(($part / $elig) * 100, 1) : 0;
          ?>
            <tr>
              <td>
                <strong><?= e($el['title']) ?></strong><br>
                <small style="color:var(--vc-muted);"><?= e($el['election_code']) ?> &middot; <?= e($el['category']) ?> &middot; Max <?= (int)$el['max_selections'] ?> choice(s)</small>
              </td>
              <td style="font-size:0.82rem;white-space:nowrap;">
                <div>Start: <?= e(format_datetime($el['start_at'], 'M j, Y g:i A')) ?></div>
                <div style="color:var(--vc-muted);">End: <?= e(format_datetime($el['end_at'], 'M j, Y g:i A')) ?></div>
              </td>
              <td><?= (int)$el['cand_count'] ?></td>
              <td>
                <strong><?= $part ?> / <?= $elig ?></strong>
                <small style="color:var(--vc-muted);">(<?= $pct ?>%)</small>
              </td>
              <td>
                <span class="badge <?= status_badge_class($el['status']) ?>"><?= e($el['status']) ?></span>
                <?php if ((int)$el['results_published'] === 1): ?>
                  <span class="badge badge-success" style="margin-left:0.25rem;">Results Published</span>
                <?php endif; ?>
              </td>
              <td>
                <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                  <?php if ($el['status'] === 'draft'): ?>
                    <a href="<?= e(url('admin/create-election.php?edit=' . $eid)) ?>" class="btn btn-outline btn-sm">Edit</a>
                    <button type="button" class="btn btn-primary btn-sm el-action-btn" data-id="<?= $eid ?>" data-action="publish">Publish</button>
                  <?php elseif ($el['status'] === 'scheduled'): ?>
                    <a href="<?= e(url('admin/create-election.php?edit=' . $eid)) ?>" class="btn btn-outline btn-sm">Edit</a>
                    <button type="button" class="btn btn-danger btn-sm el-action-btn" data-id="<?= $eid ?>" data-action="close">Close</button>
                  <?php elseif ($el['status'] === 'active'): ?>
                    <a href="<?= e(url('admin/monitoring.php?election_id=' . $eid)) ?>" class="btn btn-outline btn-sm">Monitor</a>
                    <button type="button" class="btn btn-outline btn-sm el-action-btn" data-id="<?= $eid ?>" data-action="pause">Pause</button>
                    <button type="button" class="btn btn-danger btn-sm el-action-btn" data-id="<?= $eid ?>" data-action="close">Close</button>
                  <?php elseif ($el['status'] === 'paused'): ?>
                    <button type="button" class="btn btn-success btn-sm el-action-btn" data-id="<?= $eid ?>" data-action="resume">Resume</button>
                    <button type="button" class="btn btn-danger btn-sm el-action-btn" data-id="<?= $eid ?>" data-action="close">Close</button>
                  <?php elseif ($el['status'] === 'completed'): ?>
                    <?php if ((int)$el['results_published'] === 0): ?>
                      <button type="button" class="btn btn-success btn-sm el-action-btn" data-id="<?= $eid ?>" data-action="publish_results">Publish Results</button>
                    <?php else: ?>
                      <a href="<?= e(url('admin/results.php?election_id=' . $eid)) ?>" class="btn btn-outline btn-sm">Results</a>
                    <?php endif; ?>
                    <button type="button" class="btn btn-ghost btn-sm el-action-btn" data-id="<?= $eid ?>" data-action="archive">Archive</button>
                  <?php endif; ?>

                  <button type="button" class="btn btn-outline btn-sm el-action-btn" data-id="<?= $eid ?>" data-action="duplicate" title="Duplicate election">Duplicate</button>
                  <button type="button" class="btn btn-outline btn-sm assign-modal-btn" data-id="<?= $eid ?>" data-title="<?= e($el['title']) ?>">Assign Voters</button>
                </div>
              </td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  <?php endif; ?>
</div>

<!-- Assign Voters Modal -->
<div class="modal-backdrop" id="assignVotersModal">
  <div class="modal-dialog">
    <h3 style="margin-bottom:0.4rem;">Assign Eligible Voters</h3>
    <p id="assignModalSubtitle" style="color:var(--vc-muted);font-size:0.88rem;margin-bottom:1.25rem;"></p>
    <form method="POST" action="<?= e(url('admin/elections.php')) ?>">
      <?= csrf_field() ?>
      <input type="hidden" name="form_action" value="assign_voters">
      <input type="hidden" name="election_id" id="assignElectionId">
      <div class="form-group">
        <label class="form-label" for="assignDept">Department Scope</label>
        <select class="form-select" id="assignDept" name="department_id">
          <option value="0">All Verified Active Voters</option>
          <?php foreach ($departments as $d): ?>
            <option value="<?= (int)$d['id'] ?>"><?= e($d['name']) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:0.75rem;">
        <button type="button" class="btn btn-outline" onclick="document.getElementById('assignVotersModal').classList.remove('open')">Cancel</button>
        <button type="submit" class="btn btn-primary">Assign Eligible Voters</button>
      </div>
    </form>
  </div>
</div>

<script>
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.assign-modal-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('assignElectionId').value = btn.dataset.id;
      document.getElementById('assignModalSubtitle').textContent = btn.dataset.title;
      document.getElementById('assignVotersModal').classList.add('open');
    });
  });

  document.querySelectorAll('.el-action-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const action = btn.dataset.action;
      const id = Number(btn.dataset.id);
      const ok = await VoteChain.confirmDialog({
        title: `Confirm ${action.replace('_', ' ')}`,
        message: `Are you sure you want to ${action.replace('_', ' ')} this election?`,
        confirmText: 'Proceed',
        danger: ['close', 'archive'].includes(action),
      });
      if (!ok) return;
      try {
        const res = await VoteChain.apiFetch('<?= e(url('api/elections.php')) ?>', {
          method: 'POST',
          body: JSON.stringify({ election_id: id, action })
        });
        VoteChain.showToast(res.message, 'success');
        setTimeout(() => location.reload(), 650);
      } catch (err) {
        VoteChain.showToast(err.message, 'error');
      }
    });
  });
});
</script>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
