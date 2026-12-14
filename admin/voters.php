<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['admin']);

$pageTitle = 'Voter Management';
$activeNav = 'voters';

$importSummary = null;
$formError = null;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $action = (string)($_POST['form_action'] ?? '');

    if ($action === 'add_voter') {
        $fullName = trim((string)($_POST['full_name'] ?? ''));
        $email = strtolower(trim((string)($_POST['email'] ?? '')));
        $voterCode = strtoupper(trim((string)($_POST['voter_code'] ?? ''))) ?: generate_code('VOT', 6);
        $deptId = !empty($_POST['department_id']) ? (int)$_POST['department_id'] : null;
        $classGroup = trim((string)($_POST['class_group'] ?? ''));
        $password = (string)($_POST['password'] ?? 'Voter@1234');

        if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $formError = 'Please provide a valid full name and institutional email.';
        } else {
            $dup = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? OR UPPER(user_code) = ? LIMIT 1');
            $dup->execute([$email, $voterCode]);
            if ($dup->fetch()) {
                $formError = 'A user with that email or Voter ID already exists.';
            } else {
                $roleId = (int)$pdo->query("SELECT id FROM roles WHERE slug = 'voter' LIMIT 1")->fetchColumn();
                $pdo->beginTransaction();
                $ins = $pdo->prepare("
                    INSERT INTO users (role_id, department_id, user_code, full_name, email, password_hash, class_group, account_status, verification_status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'active', 'verified')
                ");
                $ins->execute([$roleId, $deptId, $voterCode, $fullName, $email, password_hash($password, PASSWORD_BCRYPT), $classGroup ?: null]);
                $uid = (int)$pdo->lastInsertId();

                $vp = $pdo->prepare("
                    INSERT INTO voter_profiles (user_id, voter_identifier, department_id, class_group, eligibility_status, registration_source, verified_by, verified_at)
                    VALUES (?, ?, ?, ?, 'eligible', 'admin', ?, NOW())
                ");
                $vp->execute([$uid, $voterCode, $deptId, $classGroup ?: null, (int)$currentUser['id']]);
                $pdo->commit();

                log_audit($pdo, (int)$currentUser['id'], 'VOTER_CREATED', 'user', (string)$uid, "Added voter $voterCode ($email)", 'success');
                set_flash('success', "Voter $fullName ($voterCode) added and verified.");
                redirect('admin/voters.php');
            }
        }
    } elseif ($action === 'edit_voter') {
        $uid = (int)($_POST['user_id'] ?? 0);
        $fullName = trim((string)($_POST['full_name'] ?? ''));
        $email = strtolower(trim((string)($_POST['email'] ?? '')));
        $deptId = !empty($_POST['department_id']) ? (int)$_POST['department_id'] : null;
        $classGroup = trim((string)($_POST['class_group'] ?? ''));
        if ($uid > 0 && $fullName !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $pdo->prepare('UPDATE users SET full_name = ?, email = ?, department_id = ?, class_group = ? WHERE id = ?')
                ->execute([$fullName, $email, $deptId, $classGroup ?: null, $uid]);
            $pdo->prepare('UPDATE voter_profiles SET department_id = ?, class_group = ? WHERE user_id = ?')
                ->execute([$deptId, $classGroup ?: null, $uid]);
            log_audit($pdo, (int)$currentUser['id'], 'VOTER_UPDATED', 'user', (string)$uid, "Updated voter profile", 'success');
            set_flash('success', 'Voter details updated.');
            redirect('admin/voters.php');
        }
    } elseif ($action === 'csv_import' && isset($_FILES['csv_file'])) {
        $file = $_FILES['csv_file'];
        if ($file['error'] !== UPLOAD_ERR_OK) {
            $formError = 'CSV upload failed.';
        } else {
            $handle = fopen($file['tmp_name'], 'r');
            $roleId = (int)$pdo->query("SELECT id FROM roles WHERE slug = 'voter' LIMIT 1")->fetchColumn();
            $deptMap = [];
            foreach ($pdo->query('SELECT id, UPPER(code) AS code FROM departments')->fetchAll() as $d) {
                $deptMap[$d['code']] = (int)$d['id'];
            }

            $imported = 0;
            $skipped = 0;
            $errorsList = [];
            $rowNum = 0;

            while (($cols = fgetcsv($handle)) !== false) {
                $rowNum++;
                if ($rowNum === 1 && isset($cols[0]) && stripos($cols[0], 'voter') !== false) {
                    continue; // Skip header row
                }
                $voterId = strtoupper(trim((string)($cols[0] ?? '')));
                $name = trim((string)($cols[1] ?? ''));
                $email = strtolower(trim((string)($cols[2] ?? '')));
                $deptCode = strtoupper(trim((string)($cols[3] ?? '')));
                $classGroup = trim((string)($cols[4] ?? ''));
                $rawPass = trim((string)($cols[5] ?? 'Voter@1234')) ?: 'Voter@1234';

                if ($voterId === '' || $name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                    $errorsList[] = "Row $rowNum: Missing required voter_id, full_name, or valid email.";
                    continue;
                }

                $dup = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? OR UPPER(user_code) = ? LIMIT 1');
                $dup->execute([$email, $voterId]);
                if ($dup->fetch()) {
                    $skipped++;
                    continue;
                }

                $deptId = $deptMap[$deptCode] ?? null;
                $pdo->beginTransaction();
                $ins = $pdo->prepare("
                    INSERT INTO users (role_id, department_id, user_code, full_name, email, password_hash, class_group, account_status, verification_status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'active', 'verified')
                ");
                $ins->execute([$roleId, $deptId, $voterId, $name, $email, password_hash($rawPass, PASSWORD_BCRYPT), $classGroup ?: null]);
                $newUid = (int)$pdo->lastInsertId();

                $pdo->prepare("
                    INSERT INTO voter_profiles (user_id, voter_identifier, department_id, class_group, eligibility_status, registration_source, verified_by, verified_at)
                    VALUES (?, ?, ?, ?, 'eligible', 'csv_import', ?, NOW())
                ")->execute([$newUid, $voterId, $deptId, $classGroup ?: null, (int)$currentUser['id']]);
                $pdo->commit();
                $imported++;
            }
            fclose($handle);
            log_audit($pdo, (int)$currentUser['id'], 'VOTERS_CSV_IMPORTED', 'user', 'batch', "Imported $imported, skipped duplicates $skipped", 'success');
            $importSummary = compact('imported', 'skipped', 'errorsList');
        }
    }
}

$deptFilter = (int)($_GET['department_id'] ?? 0);
$statusFilter = trim((string)($_GET['status'] ?? ''));
$q = trim((string)($_GET['q'] ?? ''));

$sql = "
    SELECT u.id, u.user_code, u.full_name, u.email, u.class_group, u.account_status, u.verification_status, u.created_at,
           d.id AS department_id, d.name AS department_name,
           vp.eligibility_status, vp.registered_at,
           (SELECT COUNT(*) FROM voter_participation vpart WHERE vpart.user_id = u.id) AS elections_voted
    FROM users u
    INNER JOIN roles r ON r.id = u.role_id
    LEFT JOIN departments d ON d.id = u.department_id
    LEFT JOIN voter_profiles vp ON vp.user_id = u.id
    WHERE r.slug = 'voter'
";
$params = [];
if ($deptFilter > 0) {
    $sql .= ' AND u.department_id = ?';
    $params[] = $deptFilter;
}
if ($statusFilter !== '') {
    $sql .= ' AND u.account_status = ?';
    $params[] = $statusFilter;
}
if ($q !== '') {
    $sql .= ' AND (u.full_name LIKE ? OR u.email LIKE ? OR u.user_code LIKE ?)';
    $like = "%$q%";
    $params[] = $like;
    $params[] = $like;
    $params[] = $like;
}
$sql .= ' ORDER BY u.created_at DESC';
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$voters = $stmt->fetchAll();

$departments = $pdo->query('SELECT id, code, name FROM departments WHERE is_active = 1 ORDER BY name')->fetchAll();
$elections = $pdo->query("SELECT id, election_code, title FROM elections WHERE status IN ('draft', 'scheduled', 'active') ORDER BY start_at DESC")->fetchAll();

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Voter Management</h1>
    <p class="card-subtitle">Enroll individual voters, bulk import CSV rosters, verify eligibility, and assign elections.</p>
  </div>
  <div style="display:flex;gap:0.65rem;flex-wrap:wrap;">
    <a href="<?= e(url('api/voters.php?template=1')) ?>" class="btn btn-outline">
      <i data-lucide="download"></i> CSV Template
    </a>
    <button type="button" class="btn btn-outline" onclick="document.getElementById('csvImportModal').classList.add('open')">
      <i data-lucide="upload"></i> Bulk CSV Import
    </button>
    <button type="button" class="btn btn-primary" onclick="document.getElementById('addVoterModal').classList.add('open')">
      <i data-lucide="user-plus"></i> Add Voter
    </button>
  </div>
</div>

<?php if ($formError): ?>
  <div class="alert alert-danger"><?= e($formError) ?></div>
<?php endif; ?>

<?php if ($importSummary !== null): ?>
  <div class="alert alert-info">
    <div>
      <strong>CSV Import Summary:</strong> <?= (int)$importSummary['imported'] ?> imported, <?= (int)$importSummary['skipped'] ?> duplicate(s) skipped, <?= count($importSummary['errorsList']) ?> error(s).
      <?php if (!empty($importSummary['errorsList'])): ?>
        <ul style="margin:0.4rem 0 0;padding-left:1.1rem;">
          <?php foreach (array_slice($importSummary['errorsList'], 0, 5) as $eLine): ?>
            <li><?= e($eLine) ?></li>
          <?php endforeach; ?>
        </ul>
      <?php endif; ?>
    </div>
  </div>
<?php endif; ?>

<form method="GET" class="card" style="margin-bottom:1.25rem;padding:1rem 1.25rem;">
  <div style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:flex-end;">
    <div style="flex:1;min-width:200px;">
      <label class="form-label" for="q">Search</label>
      <input class="form-control" type="search" id="q" name="q" value="<?= e($q) ?>" placeholder="Name, email, or Voter ID">
    </div>
    <div style="min-width:190px;">
      <label class="form-label" for="department_id">Department</label>
      <select class="form-select" id="department_id" name="department_id">
        <option value="0">All Departments</option>
        <?php foreach ($departments as $d): ?>
          <option value="<?= (int)$d['id'] ?>" <?= $deptFilter === (int)$d['id'] ? 'selected' : '' ?>><?= e($d['name']) ?></option>
        <?php endforeach; ?>
      </select>
    </div>
    <div style="min-width:150px;">
      <label class="form-label" for="status">Account Status</label>
      <select class="form-select" id="status" name="status">
        <option value="">All Statuses</option>
        <?php foreach (['active', 'pending', 'inactive', 'suspended'] as $st): ?>
          <option value="<?= $st ?>" <?= $statusFilter === $st ? 'selected' : '' ?>><?= ucfirst($st) ?></option>
        <?php endforeach; ?>
      </select>
    </div>
    <button type="submit" class="btn btn-primary">Apply Filters</button>
    <a href="<?= e(url('admin/voters.php')) ?>" class="btn btn-outline">Reset</a>
  </div>
</form>

<div class="card">
  <div class="table-responsive">
    <table class="table" data-searchable>
      <thead>
        <tr>
          <th>Voter ID</th>
          <th>Full Name &amp; Email</th>
          <th>Department / Class</th>
          <th>Account</th>
          <th>Verification</th>
          <th>Participation</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        <?php foreach ($voters as $v): $vid = (int)$v['id']; ?>
          <tr>
            <td><code><?= e($v['user_code']) ?></code></td>
            <td>
              <strong><?= e($v['full_name']) ?></strong><br>
              <small style="color:var(--vc-muted);"><?= e($v['email']) ?></small>
            </td>
            <td>
              <?= e($v['department_name'] ?? '—') ?><br>
              <small style="color:var(--vc-muted);"><?= e($v['class_group'] ?? '—') ?></small>
            </td>
            <td><span class="badge <?= status_badge_class($v['account_status']) ?>"><?= e($v['account_status']) ?></span></td>
            <td><span class="badge <?= status_badge_class($v['verification_status']) ?>"><?= e($v['verification_status']) ?></span></td>
            <td><?= (int)$v['elections_voted'] ?> ballot(s)</td>
            <td>
              <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                <?php if ($v['account_status'] === 'pending' || $v['verification_status'] !== 'verified'): ?>
                  <button type="button" class="btn btn-success btn-sm voter-api-btn" data-id="<?= $vid ?>" data-action="verify_and_activate">Approve</button>
                <?php else: ?>
                  <button type="button" class="btn btn-outline btn-sm voter-api-btn" data-id="<?= $vid ?>" data-action="toggle_eligibility">
                    <?= ($v['eligibility_status'] ?? 'eligible') === 'eligible' ? 'Deactivate' : 'Activate' ?>
                  </button>
                <?php endif; ?>
                <button type="button" class="btn btn-outline btn-sm edit-voter-btn"
                        data-id="<?= $vid ?>"
                        data-name="<?= e($v['full_name']) ?>"
                        data-email="<?= e($v['email']) ?>"
                        data-dept="<?= (int)($v['department_id'] ?? 0) ?>"
                        data-class="<?= e($v['class_group'] ?? '') ?>">Edit</button>
              </div>
            </td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
</div>

<!-- Add Voter Modal -->
<div class="modal-backdrop" id="addVoterModal">
  <div class="modal-dialog">
    <h3 style="margin-bottom:1rem;">Add Individual Voter</h3>
    <form method="POST">
      <?= csrf_field() ?>
      <input type="hidden" name="form_action" value="add_voter">
      <div class="form-grid">
        <div class="form-group full">
          <label class="form-label">Full Name</label>
          <input class="form-control" type="text" name="full_name" required>
        </div>
        <div class="form-group">
          <label class="form-label">Email</label>
          <input class="form-control" type="email" name="email" required>
        </div>
        <div class="form-group">
          <label class="form-label">Voter ID (optional)</label>
          <input class="form-control" type="text" name="voter_code" placeholder="Auto-generated">
        </div>
        <div class="form-group">
          <label class="form-label">Department</label>
          <select class="form-select" name="department_id">
            <option value="">None</option>
            <?php foreach ($departments as $d): ?>
              <option value="<?= (int)$d['id'] ?>"><?= e($d['name']) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Class / Group</label>
          <input class="form-control" type="text" name="class_group" placeholder="CS-2026-A">
        </div>
        <div class="form-group full">
          <label class="form-label">Initial Password</label>
          <input class="form-control" type="text" name="password" value="Voter@1234" required>
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:0.75rem;">
        <button type="button" class="btn btn-outline" onclick="document.getElementById('addVoterModal').classList.remove('open')">Cancel</button>
        <button type="submit" class="btn btn-primary">Create Voter</button>
      </div>
    </form>
  </div>
</div>

<!-- Edit Voter Modal -->
<div class="modal-backdrop" id="editVoterModal">
  <div class="modal-dialog">
    <h3 style="margin-bottom:1rem;">Edit Voter Details</h3>
    <form method="POST">
      <?= csrf_field() ?>
      <input type="hidden" name="form_action" value="edit_voter">
      <input type="hidden" name="user_id" id="editVoterId">
      <div class="form-group">
        <label class="form-label">Full Name</label>
        <input class="form-control" type="text" name="full_name" id="editVoterName" required>
      </div>
      <div class="form-group">
        <label class="form-label">Email</label>
        <input class="form-control" type="email" name="email" id="editVoterEmail" required>
      </div>
      <div class="form-group">
        <label class="form-label">Department</label>
        <select class="form-select" name="department_id" id="editVoterDept">
          <option value="">None</option>
          <?php foreach ($departments as $d): ?>
            <option value="<?= (int)$d['id'] ?>"><?= e($d['name']) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Class / Group</label>
        <input class="form-control" type="text" name="class_group" id="editVoterClass">
      </div>
      <div style="display:flex;justify-content:flex-end;gap:0.75rem;">
        <button type="button" class="btn btn-outline" onclick="document.getElementById('editVoterModal').classList.remove('open')">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Changes</button>
      </div>
    </form>
  </div>
</div>

<!-- CSV Import Modal -->
<div class="modal-backdrop" id="csvImportModal">
  <div class="modal-dialog">
    <h3 style="margin-bottom:0.4rem;">Bulk Import Voters (CSV)</h3>
    <p style="color:var(--vc-muted);font-size:0.86rem;margin-bottom:1rem;">Columns: <code>voter_id, full_name, email, department_code, class_group, password</code></p>
    <form method="POST" enctype="multipart/form-data">
      <?= csrf_field() ?>
      <input type="hidden" name="form_action" value="csv_import">
      <div class="form-group">
        <label class="form-label">Select CSV File</label>
        <input class="form-control" type="file" name="csv_file" accept=".csv,text/csv" required>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:0.75rem;">
        <button type="button" class="btn btn-outline" onclick="document.getElementById('csvImportModal').classList.remove('open')">Cancel</button>
        <button type="submit" class="btn btn-primary">Import Voters</button>
      </div>
    </form>
  </div>
</div>

<script>
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.edit-voter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('editVoterId').value = btn.dataset.id;
      document.getElementById('editVoterName').value = btn.dataset.name;
      document.getElementById('editVoterEmail').value = btn.dataset.email;
      document.getElementById('editVoterDept').value = btn.dataset.dept || '';
      document.getElementById('editVoterClass').value = btn.dataset.class || '';
      document.getElementById('editVoterModal').classList.add('open');
    });
  });

  document.querySelectorAll('.voter-api-btn').forEach(btn => {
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
});
</script>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
