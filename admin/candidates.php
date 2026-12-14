<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['admin']);

$pageTitle = 'Candidate Management';
$activeNav = 'candidates';
$error = null;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $action = (string)($_POST['form_action'] ?? '');

    if ($action === 'save_candidate') {
        $cid = (int)($_POST['candidate_id'] ?? 0);
        $fullName = trim((string)($_POST['full_name'] ?? ''));
        $deptId = !empty($_POST['department_id']) ? (int)$_POST['department_id'] : null;
        $classGroup = trim((string)($_POST['class_group'] ?? ''));
        $position = trim((string)($_POST['position_title'] ?? ''));
        $bio = trim((string)($_POST['short_bio'] ?? ''));
        $manifesto = trim((string)($_POST['manifesto'] ?? ''));
        $assignElectionId = (int)($_POST['election_id'] ?? 0);

        $photoPath = null;
        if (!empty($_FILES['photo']['name'])) {
            $up = handle_image_upload($_FILES['photo'], 'candidates');
            if (!$up['ok']) {
                $error = $up['error'];
            } else {
                $photoPath = $up['path'];
            }
        }

        if ($error === null && $fullName !== '' && $position !== '') {
            if ($cid > 0) {
                $sql = 'UPDATE candidate_profiles SET full_name=?, department_id=?, class_group=?, position_title=?, short_bio=?, manifesto=?';
                $params = [$fullName, $deptId, $classGroup ?: null, $position, $bio, $manifesto];
                if ($photoPath !== null) {
                    $sql .= ', photo_path=?';
                    $params[] = $photoPath;
                }
                $sql .= ' WHERE id=?';
                $params[] = $cid;
                $pdo->prepare($sql)->execute($params);
                log_audit($pdo, (int)$currentUser['id'], 'CANDIDATE_UPDATED', 'candidate', (string)$cid, "Updated candidate $fullName", 'success');
                set_flash('success', 'Candidate profile updated.');
            } else {
                $code = generate_code('CAN', 6);
                $ins = $pdo->prepare("
                    INSERT INTO candidate_profiles (candidate_code, full_name, department_id, class_group, position_title, photo_path, short_bio, manifesto, approval_status, approved_by, approved_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, NOW())
                ");
                $ins->execute([$code, $fullName, $deptId, $classGroup ?: null, $position, $photoPath, $bio, $manifesto, (int)$currentUser['id']]);
                $newCid = (int)$pdo->lastInsertId();

                if ($assignElectionId > 0) {
                    $pdo->prepare("INSERT IGNORE INTO election_candidates (election_id, candidate_id, ballot_order) VALUES (?, ?, 99)")
                        ->execute([$assignElectionId, $newCid]);
                }
                log_audit($pdo, (int)$currentUser['id'], 'CANDIDATE_CREATED', 'candidate', (string)$newCid, "Created candidate $fullName", 'success');
                set_flash('success', "Candidate $fullName added and approved.");
            }
            redirect('admin/candidates.php');
        }
    }
}

$candidates = $pdo->query("
    SELECT cp.*, d.name AS dept_name,
           GROUP_CONCAT(DISTINCT e.election_code SEPARATOR ', ') AS assigned_elections
    FROM candidate_profiles cp
    LEFT JOIN departments d ON d.id = cp.department_id
    LEFT JOIN election_candidates ec ON ec.candidate_id = cp.id
    LEFT JOIN elections e ON e.id = ec.election_id
    GROUP BY cp.id
    ORDER BY cp.created_at DESC
")->fetchAll();

$departments = $pdo->query('SELECT id, name FROM departments WHERE is_active = 1 ORDER BY name')->fetchAll();
$elections = $pdo->query("SELECT id, election_code, title FROM elections WHERE status IN ('draft', 'scheduled') ORDER BY start_at DESC")->fetchAll();

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Candidate Management</h1>
    <p class="card-subtitle">Manage candidate profiles, photographs, manifestos, approvals, and ballot assignments.</p>
  </div>
  <button type="button" class="btn btn-primary" onclick="openCandidateModal()">
    <i data-lucide="user-plus"></i> Add Candidate
  </button>
</div>

<?php if ($error): ?>
  <div class="alert alert-danger"><?= e($error) ?></div>
<?php endif; ?>

<div class="candidates-grid">
  <?php foreach ($candidates as $c): $cid = (int)$c['id']; ?>
    <article class="candidate-card" style="border-width:1px;">
      <div style="display:flex;gap:0.9rem;align-items:center;">
        <?php if (!empty($c['photo_path'])): ?>
          <img src="<?= e(url($c['photo_path'])) ?>" alt="<?= e($c['full_name']) ?>" class="candidate-avatar">
        <?php else: ?>
          <div class="candidate-avatar"><?= e(strtoupper(substr($c['full_name'], 0, 1))) ?></div>
        <?php endif; ?>
        <div style="min-width:0;flex:1;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.35rem;">
            <strong style="font-size:1rem;color:var(--vc-navy);"><?= e($c['full_name']) ?></strong>
            <span class="badge <?= status_badge_class($c['approval_status']) ?>"><?= e($c['approval_status']) ?></span>
          </div>
          <div style="font-size:0.82rem;color:var(--vc-indigo);font-weight:600;"><?= e($c['position_title']) ?></div>
          <div style="font-size:0.76rem;color:var(--vc-muted);"><?= e($c['candidate_code']) ?> &middot; <?= e($c['dept_name'] ?? 'General') ?></div>
        </div>
      </div>

      <p style="margin:0;font-size:0.86rem;color:var(--vc-text);"><?= e($c['short_bio'] ?: 'No biography provided.') ?></p>
      <div style="font-size:0.78rem;color:var(--vc-muted);">
        <strong>Elections:</strong> <?= e($c['assigned_elections'] ?: 'Unassigned') ?>
      </div>

      <div style="display:flex;gap:0.45rem;flex-wrap:wrap;margin-top:auto;padding-top:0.5rem;border-top:1px solid var(--vc-border);">
        <button type="button" class="btn btn-outline btn-sm"
                onclick='openCandidateModal(<?= json_encode($c, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT) ?>)'>Edit</button>
        <?php if ($c['approval_status'] !== 'approved'): ?>
          <button type="button" class="btn btn-success btn-sm cand-api-btn" data-id="<?= $cid ?>" data-action="approve">Approve</button>
        <?php endif; ?>
        <?php if ($c['approval_status'] !== 'rejected'): ?>
          <button type="button" class="btn btn-danger btn-sm cand-api-btn" data-id="<?= $cid ?>" data-action="reject">Reject</button>
        <?php endif; ?>
      </div>
    </article>
  <?php endforeach; ?>
</div>

<!-- Candidate Modal -->
<div class="modal-backdrop" id="candidateModal">
  <div class="modal-dialog">
    <h3 id="candModalTitle" style="margin-bottom:1rem;">Add Candidate</h3>
    <form method="POST" enctype="multipart/form-data">
      <?= csrf_field() ?>
      <input type="hidden" name="form_action" value="save_candidate">
      <input type="hidden" name="candidate_id" id="candId" value="0">
      <div class="form-grid">
        <div class="form-group full">
          <label class="form-label">Candidate Name</label>
          <input class="form-control" type="text" name="full_name" id="candName" required>
        </div>
        <div class="form-group">
          <label class="form-label">Election Position</label>
          <input class="form-control" type="text" name="position_title" id="candPosition" required>
        </div>
        <div class="form-group">
          <label class="form-label">Department</label>
          <select class="form-select" name="department_id" id="candDept">
            <option value="">General</option>
            <?php foreach ($departments as $d): ?>
              <option value="<?= (int)$d['id'] ?>"><?= e($d['name']) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Class / Cohort</label>
          <input class="form-control" type="text" name="class_group" id="candClass">
        </div>
        <div class="form-group">
          <label class="form-label">Profile Photo (JPG/PNG/WEBP, max 2MB)</label>
          <input class="form-control" type="file" name="photo" accept="image/jpeg,image/png,image/webp">
        </div>
        <div class="form-group full" id="candElectionWrap">
          <label class="form-label">Assign to Draft/Scheduled Election (optional)</label>
          <select class="form-select" name="election_id">
            <option value="0">None</option>
            <?php foreach ($elections as $el): ?>
              <option value="<?= (int)$el['id'] ?>"><?= e($el['election_code'] . ' — ' . $el['title']) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="form-group full">
          <label class="form-label">Short Biography</label>
          <textarea class="form-control" name="short_bio" id="candBio" rows="2"></textarea>
        </div>
        <div class="form-group full">
          <label class="form-label">Manifesto</label>
          <textarea class="form-control" name="manifesto" id="candManifesto" rows="3"></textarea>
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:0.75rem;">
        <button type="button" class="btn btn-outline" onclick="document.getElementById('candidateModal').classList.remove('open')">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Candidate</button>
      </div>
    </form>
  </div>
</div>

<script>
function openCandidateModal(cand = null) {
  document.getElementById('candModalTitle').textContent = cand ? 'Edit Candidate' : 'Add Candidate';
  document.getElementById('candId').value = cand ? cand.id : 0;
  document.getElementById('candName').value = cand ? cand.full_name : '';
  document.getElementById('candPosition').value = cand ? cand.position_title : '';
  document.getElementById('candDept').value = cand && cand.department_id ? cand.department_id : '';
  document.getElementById('candClass').value = cand ? (cand.class_group || '') : '';
  document.getElementById('candBio').value = cand ? (cand.short_bio || '') : '';
  document.getElementById('candManifesto').value = cand ? (cand.manifesto || '') : '';
  document.getElementById('candElectionWrap').style.display = cand ? 'none' : 'block';
  document.getElementById('candidateModal').classList.add('open');
}

document.querySelectorAll('.cand-api-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    try {
      const res = await VoteChain.apiFetch('<?= e(url('api/candidates.php')) ?>', {
        method: 'POST',
        body: JSON.stringify({ candidate_id: Number(btn.dataset.id), action: btn.dataset.action })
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
