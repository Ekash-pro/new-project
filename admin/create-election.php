<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['admin']);

$editId = (int)($_GET['edit'] ?? 0);
$editing = null;
$selectedCandidates = [];

if ($editId > 0) {
    $stmt = $pdo->prepare('SELECT * FROM elections WHERE id = ? LIMIT 1');
    $stmt->execute([$editId]);
    $editing = $stmt->fetch();
    if (!$editing) {
        set_flash('error', 'Election not found.');
        redirect('admin/elections.php');
    }
    if (!in_array($editing['status'], ['draft', 'scheduled'], true)) {
        set_flash('warning', 'Ballot configuration cannot be edited after voting begins.');
        redirect('admin/elections.php');
    }
    $cStmt = $pdo->prepare('SELECT candidate_id FROM election_candidates WHERE election_id = ?');
    $cStmt->execute([$editId]);
    $selectedCandidates = array_map('intval', $cStmt->fetchAll(PDO::FETCH_COLUMN));
}

$pageTitle = $editing ? 'Edit Election Configuration' : 'Create Election';
$activeNav = 'create-election';

$departments = $pdo->query('SELECT id, name FROM departments WHERE is_active = 1 ORDER BY name')->fetchAll();
$approvedCandidates = $pdo->query("
    SELECT cp.*, d.name AS dept_name
    FROM candidate_profiles cp
    LEFT JOIN departments d ON d.id = cp.department_id
    WHERE cp.approval_status = 'approved'
    ORDER BY cp.full_name ASC
")->fetchAll();

$errors = [];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $title = trim((string)($_POST['title'] ?? ''));
    $description = trim((string)($_POST['description'] ?? ''));
    $category = trim((string)($_POST['category'] ?? 'General'));
    $instructions = trim((string)($_POST['instructions'] ?? ''));
    $eligibleGroup = trim((string)($_POST['eligible_group'] ?? 'All Verified Voters'));
    $deptId = !empty($_POST['eligible_department_id']) ? (int)$_POST['eligible_department_id'] : null;
    $classGroup = trim((string)($_POST['eligible_class_group'] ?? ''));
    $maxSelections = max(1, (int)($_POST['max_selections'] ?? 1));
    $startDate = (string)($_POST['start_date'] ?? '');
    $startTime = (string)($_POST['start_time'] ?? '08:00');
    $endDate = (string)($_POST['end_date'] ?? '');
    $endTime = (string)($_POST['end_time'] ?? '18:00');
    $status = (string)($_POST['status'] ?? 'draft');
    $resultPolicy = (string)($_POST['result_policy'] ?? 'after_close');
    $releaseAtRaw = trim((string)($_POST['results_release_at'] ?? ''));
    $allowLive = !empty($_POST['allow_live_counts']) ? 1 : 0;
    $lowTurnout = max(1, min(100, (float)($_POST['low_turnout_threshold'] ?? 30)));
    $candIds = array_map('intval', (array)($_POST['candidate_ids'] ?? []));
    $autoAssignVoters = !empty($_POST['auto_assign_voters']);

    if (mb_strlen($title) < 4) {
        $errors[] = 'Election title must be at least 4 characters.';
    }
    $startAt = $startDate . ' ' . $startTime . ':00';
    $endAt = $endDate . ' ' . $endTime . ':00';
    $startTs = strtotime($startAt);
    $endTs = strtotime($endAt);

    if (!$startTs || !$endTs || $endTs <= $startTs) {
        $errors[] = 'Invalid schedule: End date & time must be strictly after Start date & time.';
    }

    if (!in_array($status, ['draft', 'scheduled', 'active'], true)) {
        $status = 'draft';
    }
    if (in_array($status, ['scheduled', 'active'], true) && count($candIds) < 1) {
        $errors[] = 'Please select at least 1 approved candidate before publishing or scheduling.';
    }
    if ($maxSelections > max(1, count($candIds)) && count($candIds) > 0) {
        $errors[] = 'Maximum permitted selections cannot exceed total assigned candidates.';
    }

    $releaseAt = null;
    if ($resultPolicy === 'scheduled_release') {
        $relTs = strtotime($releaseAtRaw);
        if (!$relTs || $relTs < $endTs) {
            $errors[] = 'Scheduled result release timestamp must be at or after the election end time.';
        } else {
            $releaseAt = date('Y-m-d H:i:s', $relTs);
        }
    }

    if (empty($errors)) {
        // Normalize active/scheduled status vs server clock
        $now = time();
        if ($status === 'active' && $startTs > $now) {
            $status = 'scheduled';
        } elseif ($status === 'scheduled' && $startTs <= $now && $endTs > $now) {
            $status = 'active';
        }

        $pdo->beginTransaction();
        try {
            if ($editing) {
                $upd = $pdo->prepare("
                    UPDATE elections
                    SET title=?, description=?, category=?, instructions=?, eligible_group=?,
                        eligible_department_id=?, eligible_class_group=?, max_selections=?,
                        start_at=?, end_at=?, status=?, result_policy=?, results_release_at=?,
                        allow_live_counts=?, low_turnout_threshold=?
                    WHERE id=?
                ");
                $upd->execute([
                    $title, $description, $category, $instructions, $eligibleGroup,
                    $deptId, $classGroup ?: null, $maxSelections,
                    $startAt, $endAt, $status, $resultPolicy, $releaseAt,
                    $allowLive, $lowTurnout, $editId
                ]);
                $electionId = $editId;
                $pdo->prepare('DELETE FROM election_candidates WHERE election_id = ?')->execute([$electionId]);
                $auditAction = 'ELECTION_UPDATED';
            } else {
                $code = generate_code('ELC', 6);
                $ins = $pdo->prepare("
                    INSERT INTO elections (
                        election_code, title, description, category, instructions,
                        eligible_group, eligible_department_id, eligible_class_group,
                        max_selections, start_at, end_at, status, result_policy,
                        results_release_at, allow_live_counts, low_turnout_threshold, created_by
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ");
                $ins->execute([
                    $code, $title, $description, $category, $instructions,
                    $eligibleGroup, $deptId, $classGroup ?: null,
                    $maxSelections, $startAt, $endAt, $status, $resultPolicy,
                    $releaseAt, $allowLive, $lowTurnout, (int)$currentUser['id']
                ]);
                $electionId = (int)$pdo->lastInsertId();
                $auditAction = 'ELECTION_CREATED';
            }

            $candIns = $pdo->prepare('INSERT INTO election_candidates (election_id, candidate_id, ballot_order) VALUES (?, ?, ?)');
            $order = 1;
            foreach ($candIds as $cid) {
                $candIns->execute([$electionId, $cid, $order++]);
            }

            if ($autoAssignVoters) {
                $vSql = "
                    SELECT u.id FROM users u
                    INNER JOIN roles r ON r.id = u.role_id
                    LEFT JOIN voter_profiles vp ON vp.user_id = u.id
                    WHERE r.slug = 'voter' AND u.account_status = 'active' AND u.verification_status = 'verified'
                      AND (vp.id IS NULL OR vp.eligibility_status = 'eligible')
                ";
                $vParams = [];
                if ($deptId) {
                    $vSql .= ' AND u.department_id = ?';
                    $vParams[] = $deptId;
                }
                if ($classGroup !== '') {
                    $vSql .= ' AND u.class_group = ?';
                    $vParams[] = $classGroup;
                }
                $vStmt = $pdo->prepare($vSql);
                $vStmt->execute($vParams);
                $eligIns = $pdo->prepare("
                    INSERT INTO election_voter_eligibility (election_id, user_id, is_eligible, assigned_by)
                    VALUES (?, ?, 1, ?)
                    ON DUPLICATE KEY UPDATE is_eligible = 1
                ");
                foreach ($vStmt->fetchAll(PDO::FETCH_COLUMN) as $vid) {
                    $eligIns->execute([$electionId, (int)$vid, (int)$currentUser['id']]);
                }
            }

            $pdo->commit();
            log_audit($pdo, (int)$currentUser['id'], $auditAction, 'election', (string)$electionId, "Saved election '$title' ($status)", 'success');
            if ($status === 'active') {
                notify_eligible_voters($pdo, $electionId, 'election_started', 'Election Open: ' . $title, 'You are eligible to cast your ballot now.', 'info');
            }
            set_flash('success', 'Election saved successfully.');
            redirect('admin/elections.php');
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            error_log('[VoteChain Create Election] ' . $e->getMessage());
            $errors[] = 'Database error saving election configuration.';
        }
    }
}

$defaultStart = $editing ? date('Y-m-d', strtotime($editing['start_at'])) : date('Y-m-d');
$defaultStartT = $editing ? date('H:i', strtotime($editing['start_at'])) : date('H:i');
$defaultEnd = $editing ? date('Y-m-d', strtotime($editing['end_at'])) : date('Y-m-d', strtotime('+7 days'));
$defaultEndT = $editing ? date('H:i', strtotime($editing['end_at'])) : '18:00';

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title"><?= e($pageTitle) ?></h1>
    <p class="card-subtitle">Configure ballot rules, schedule window, eligible voter group, and publication policy.</p>
  </div>
  <a href="<?= e(url('admin/elections.php')) ?>" class="btn btn-outline">Back to Elections</a>
</div>

<?php if (!empty($errors)): ?>
  <div class="alert alert-danger">
    <ul style="margin:0;padding-left:1.1rem;">
      <?php foreach ($errors as $err): ?><li><?= e($err) ?></li><?php endforeach; ?>
    </ul>
  </div>
<?php endif; ?>

<form method="POST" class="card">
  <?= csrf_field() ?>
  <div class="form-grid">
    <div class="form-group full">
      <label class="form-label" for="title">Election Title</label>
      <input class="form-control" type="text" id="title" name="title" required
             value="<?= e($_POST['title'] ?? $editing['title'] ?? '') ?>" placeholder="e.g. 2026 Faculty Senate Election">
    </div>

    <div class="form-group">
      <label class="form-label" for="category">Election Category</label>
      <input class="form-control" type="text" id="category" name="category" required
             value="<?= e($_POST['category'] ?? $editing['category'] ?? 'Student Governance') ?>">
    </div>

    <div class="form-group">
      <label class="form-label" for="max_selections">Maximum Permitted Selections</label>
      <input class="form-control" type="number" id="max_selections" name="max_selections" min="1" max="20"
             value="<?= e((string)($_POST['max_selections'] ?? $editing['max_selections'] ?? get_setting($pdo, 'default_max_selections', '1'))) ?>">
    </div>

    <div class="form-group full">
      <label class="form-label" for="description">Election Description</label>
      <textarea class="form-control" id="description" name="description" rows="2"><?= e($_POST['description'] ?? $editing['description'] ?? '') ?></textarea>
    </div>

    <div class="form-group full">
      <label class="form-label" for="instructions">Voter Ballot Instructions</label>
      <textarea class="form-control" id="instructions" name="instructions" rows="2"><?= e($_POST['instructions'] ?? $editing['instructions'] ?? 'Select your preferred candidate(s), review carefully, and submit. Ballots are final once cast.') ?></textarea>
    </div>

    <div class="form-group">
      <label class="form-label" for="start_date">Start Date</label>
      <input class="form-control" type="date" id="start_date" name="start_date" required value="<?= e($_POST['start_date'] ?? $defaultStart) ?>">
    </div>
    <div class="form-group">
      <label class="form-label" for="start_time">Start Time</label>
      <input class="form-control" type="time" id="start_time" name="start_time" required value="<?= e($_POST['start_time'] ?? $defaultStartT) ?>">
    </div>

    <div class="form-group">
      <label class="form-label" for="end_date">End Date</label>
      <input class="form-control" type="date" id="end_date" name="end_date" required value="<?= e($_POST['end_date'] ?? $defaultEnd) ?>">
    </div>
    <div class="form-group">
      <label class="form-label" for="end_time">End Time</label>
      <input class="form-control" type="time" id="end_time" name="end_time" required value="<?= e($_POST['end_time'] ?? $defaultEndT) ?>">
    </div>

    <div class="form-group">
      <label class="form-label" for="eligible_group">Eligible Voter Group Label</label>
      <input class="form-control" type="text" id="eligible_group" name="eligible_group"
             value="<?= e($_POST['eligible_group'] ?? $editing['eligible_group'] ?? 'All Verified Voters') ?>">
    </div>

    <div class="form-group">
      <label class="form-label" for="eligible_department_id">Restrict to Department (optional)</label>
      <select class="form-select" id="eligible_department_id" name="eligible_department_id">
        <option value="">All Departments</option>
        <?php foreach ($departments as $d): ?>
          <option value="<?= (int)$d['id'] ?>" <?= ((string)($_POST['eligible_department_id'] ?? $editing['eligible_department_id'] ?? '') === (string)$d['id']) ? 'selected' : '' ?>>
            <?= e($d['name']) ?>
          </option>
        <?php endforeach; ?>
      </select>
    </div>

    <div class="form-group">
      <label class="form-label" for="eligible_class_group">Restrict to Class/Group (optional)</label>
      <input class="form-control" type="text" id="eligible_class_group" name="eligible_class_group"
             value="<?= e($_POST['eligible_class_group'] ?? $editing['eligible_class_group'] ?? '') ?>" placeholder="e.g. CS-2026-A">
    </div>

    <div class="form-group">
      <label class="form-label" for="low_turnout_threshold">Low Turnout Alert Threshold (%)</label>
      <input class="form-control" type="number" step="0.5" min="1" max="100" id="low_turnout_threshold" name="low_turnout_threshold"
             value="<?= e((string)($_POST['low_turnout_threshold'] ?? $editing['low_turnout_threshold'] ?? get_setting($pdo, 'low_turnout_alert_threshold', '30'))) ?>">
    </div>

    <div class="form-group">
      <label class="form-label" for="status">Initial Status</label>
      <select class="form-select" id="status" name="status">
        <?php $st = $_POST['status'] ?? $editing['status'] ?? 'draft'; ?>
        <option value="draft" <?= $st === 'draft' ? 'selected' : '' ?>>Draft (Save for review)</option>
        <option value="scheduled" <?= $st === 'scheduled' ? 'selected' : '' ?>>Scheduled (Open at Start Time)</option>
        <option value="active" <?= $st === 'active' ? 'selected' : '' ?>>Publish Active Now</option>
      </select>
    </div>

    <div class="form-group">
      <label class="form-label" for="result_policy">Result Publication Policy</label>
      <select class="form-select" id="result_policy" name="result_policy">
        <?php $rp = $_POST['result_policy'] ?? $editing['result_policy'] ?? get_setting($pdo, 'default_result_policy', 'after_close'); ?>
        <option value="after_close" <?= $rp === 'after_close' ? 'selected' : '' ?>>Auto-publish immediately after close</option>
        <option value="manual_publish" <?= $rp === 'manual_publish' ? 'selected' : '' ?>>Manual Administrator publication</option>
        <option value="scheduled_release" <?= $rp === 'scheduled_release' ? 'selected' : '' ?>>Scheduled release date/time</option>
      </select>
    </div>

    <div class="form-group full" id="releaseAtWrap" style="display:<?= $rp === 'scheduled_release' ? 'block' : 'none' ?>;">
      <label class="form-label" for="results_release_at">Scheduled Results Release Timestamp</label>
      <input class="form-control" type="datetime-local" id="results_release_at" name="results_release_at"
             value="<?= e(!empty($editing['results_release_at']) ? date('Y-m-d\TH:i', strtotime($editing['results_release_at'])) : '') ?>">
    </div>

    <div class="form-group full">
      <label class="form-label">Select Approved Candidates for Ballot</label>
      <?php if (empty($approvedCandidates)): ?>
        <div class="alert alert-warning">No approved candidates found. Approve candidates first in Candidate Management.</div>
      <?php else: ?>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:0.75rem;padding:0.85rem;border:1px solid var(--vc-border);border-radius:10px;background:var(--vc-bg);">
          <?php
            $checkedSet = !empty($_POST) ? array_map('intval', (array)($_POST['candidate_ids'] ?? [])) : $selectedCandidates;
            foreach ($approvedCandidates as $cand):
              $cid = (int)$cand['id'];
          ?>
            <label style="display:flex;align-items:flex-start;gap:0.55rem;padding:0.6rem;background:#fff;border:1px solid var(--vc-border);border-radius:8px;cursor:pointer;">
              <input type="checkbox" name="candidate_ids[]" value="<?= $cid ?>" <?= in_array($cid, $checkedSet, true) ? 'checked' : '' ?> style="margin-top:0.25rem;">
              <span>
                <strong style="display:block;font-size:0.88rem;"><?= e($cand['full_name']) ?></strong>
                <small style="color:var(--vc-muted);"><?= e($cand['position_title']) ?> &middot; <?= e($cand['dept_name'] ?? 'General') ?></small>
              </span>
            </label>
          <?php endforeach; ?>
        </div>
      <?php endif; ?>
    </div>

    <div class="form-group full" style="display:flex;gap:1.5rem;flex-wrap:wrap;">
      <label style="display:inline-flex;align-items:center;gap:0.5rem;cursor:pointer;font-size:0.9rem;">
        <input type="checkbox" name="auto_assign_voters" value="1" checked>
        Automatically assign matching verified eligible voters
      </label>
      <label style="display:inline-flex;align-items:center;gap:0.5rem;cursor:pointer;font-size:0.9rem;">
        <input type="checkbox" name="allow_live_counts" value="1" <?= !empty($editing['allow_live_counts']) ? 'checked' : '' ?>>
        Authorize admin live tally preview during voting (disabled by default for ballot secrecy)
      </label>
    </div>
  </div>

  <div style="display:flex;justify-content:flex-end;gap:0.75rem;margin-top:1rem;">
    <a href="<?= e(url('admin/elections.php')) ?>" class="btn btn-outline">Cancel</a>
    <button type="submit" class="btn btn-primary btn-lg">Save Election</button>
  </div>
</form>

<script>
document.getElementById('result_policy')?.addEventListener('change', (e) => {
  document.getElementById('releaseAtWrap').style.display = e.target.value === 'scheduled_release' ? 'block' : 'none';
});
</script>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
