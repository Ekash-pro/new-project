<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['admin']);

$pageTitle = 'Election Officers';
$activeNav = 'officers';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $action = (string)($_POST['form_action'] ?? '');

    if ($action === 'create_officer') {
        $name = trim((string)($_POST['full_name'] ?? ''));
        $email = strtolower(trim((string)($_POST['email'] ?? '')));
        $deptId = !empty($_POST['department_id']) ? (int)$_POST['department_id'] : null;
        $pass = (string)($_POST['password'] ?? 'Officer@1234');

        if ($name !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $dup = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1');
            $dup->execute([$email]);
            if ($dup->fetch()) {
                set_flash('error', 'Email already registered.');
            } else {
                $roleId = (int)$pdo->query("SELECT id FROM roles WHERE slug = 'election_officer' LIMIT 1")->fetchColumn();
                $code = generate_code('OFF', 5);
                $pdo->prepare("
                    INSERT INTO users (role_id, department_id, user_code, full_name, email, password_hash, account_status, verification_status)
                    VALUES (?, ?, ?, ?, ?, ?, 'active', 'verified')
                ")->execute([$roleId, $deptId, $code, $name, $email, password_hash($pass, PASSWORD_BCRYPT)]);
                $newId = (int)$pdo->lastInsertId();
                log_audit($pdo, (int)$currentUser['id'], 'OFFICER_CREATED', 'user', (string)$newId, "Created election officer $name", 'success');
                set_flash('success', "Election Officer $name ($code) created.");
            }
        }
        redirect('admin/officers.php');
    } elseif ($action === 'assign_election') {
        $officerId = (int)($_POST['officer_user_id'] ?? 0);
        $electionId = (int)($_POST['election_id'] ?? 0);
        $canManageVoters = !empty($_POST['can_manage_voters']) ? 1 : 0;
        $canPause = !empty($_POST['can_pause_election']) ? 1 : 0;
        if ($officerId > 0 && $electionId > 0) {
            $pdo->prepare("
                INSERT INTO election_officers (election_id, officer_user_id, can_manage_voters, can_pause_election)
                VALUES (?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE can_manage_voters = VALUES(can_manage_voters), can_pause_election = VALUES(can_pause_election)
            ")->execute([$electionId, $officerId, $canManageVoters, $canPause]);
            log_audit($pdo, (int)$currentUser['id'], 'OFFICER_ASSIGNED', 'election', (string)$electionId, "Assigned officer #$officerId", 'success');
            set_flash('success', 'Officer assigned to election.');
        }
        redirect('admin/officers.php');
    }
}

$officers = $pdo->query("
    SELECT u.*, d.name AS dept_name,
           GROUP_CONCAT(CONCAT(e.election_code, IF(eo.can_pause_election=1, ' [Pause]', '')) SEPARATOR ', ') AS assigned_list
    FROM users u
    INNER JOIN roles r ON r.id = u.role_id
    LEFT JOIN departments d ON d.id = u.department_id
    LEFT JOIN election_officers eo ON eo.officer_user_id = u.id
    LEFT JOIN elections e ON e.id = eo.election_id
    WHERE r.slug = 'election_officer'
    GROUP BY u.id
    ORDER BY u.created_at DESC
")->fetchAll();

$elections = $pdo->query("SELECT id, election_code, title FROM elections WHERE status <> 'archived' ORDER BY start_at DESC")->fetchAll();
$departments = $pdo->query('SELECT id, name FROM departments WHERE is_active = 1 ORDER BY name')->fetchAll();

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Election Officers</h1>
    <p class="card-subtitle">Provision officers and delegate election monitoring and voter verification scopes.</p>
  </div>
  <button type="button" class="btn btn-primary" onclick="document.getElementById('addOfficerModal').classList.add('open')">
    <i data-lucide="shield-plus"></i> Add Officer
  </button>
</div>

<div class="grid-2">
  <div class="card">
    <h2 class="card-title" style="margin-bottom:1rem;">Registered Election Officers</h2>
    <div class="table-responsive">
      <table class="table" data-searchable>
        <thead>
          <tr><th>Officer</th><th>Department</th><th>Assigned Elections</th><th>Status</th></tr>
        </thead>
        <tbody>
          <?php foreach ($officers as $off): ?>
            <tr>
              <td><strong><?= e($off['full_name']) ?></strong><br><small style="color:var(--vc-muted);"><?= e($off['email']) ?> (<?= e($off['user_code']) ?>)</small></td>
              <td><?= e($off['dept_name'] ?? '—') ?></td>
              <td><?= e($off['assigned_list'] ?: 'None assigned') ?></td>
              <td><span class="badge <?= status_badge_class($off['account_status']) ?>"><?= e($off['account_status']) ?></span></td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  </div>

  <div class="card">
    <h2 class="card-title" style="margin-bottom:1rem;">Assign Officer to Election</h2>
    <form method="POST">
      <?= csrf_field() ?>
      <input type="hidden" name="form_action" value="assign_election">
      <div class="form-group">
        <label class="form-label">Election Officer</label>
        <select class="form-select" name="officer_user_id" required>
          <?php foreach ($officers as $off): ?>
            <option value="<?= (int)$off['id'] ?>"><?= e($off['full_name'] . ' (' . $off['user_code'] . ')') ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Election</label>
        <select class="form-select" name="election_id" required>
          <?php foreach ($elections as $el): ?>
            <option value="<?= (int)$el['id'] ?>"><?= e($el['election_code'] . ' — ' . $el['title']) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div class="form-group" style="display:grid;gap:0.5rem;">
        <label style="display:flex;align-items:center;gap:0.5rem;"><input type="checkbox" name="can_manage_voters" value="1" checked> Can verify &amp; manage voter eligibility</label>
        <label style="display:flex;align-items:center;gap:0.5rem;"><input type="checkbox" name="can_pause_election" value="1"> Authorized to pause/resume election</label>
      </div>
      <button type="submit" class="btn btn-primary">Save Assignment</button>
    </form>
  </div>
</div>

<div class="modal-backdrop" id="addOfficerModal">
  <div class="modal-dialog">
    <h3 style="margin-bottom:1rem;">Create Election Officer</h3>
    <form method="POST">
      <?= csrf_field() ?>
      <input type="hidden" name="form_action" value="create_officer">
      <div class="form-group"><label class="form-label">Full Name</label><input class="form-control" type="text" name="full_name" required></div>
      <div class="form-group"><label class="form-label">Email</label><input class="form-control" type="email" name="email" required></div>
      <div class="form-group">
        <label class="form-label">Department</label>
        <select class="form-select" name="department_id">
          <option value="">General</option>
          <?php foreach ($departments as $d): ?><option value="<?= (int)$d['id'] ?>"><?= e($d['name']) ?></option><?php endforeach; ?>
        </select>
      </div>
      <div class="form-group"><label class="form-label">Initial Password</label><input class="form-control" type="text" name="password" value="Officer@1234" required></div>
      <div style="display:flex;justify-content:flex-end;gap:0.75rem;">
        <button type="button" class="btn btn-outline" onclick="document.getElementById('addOfficerModal').classList.remove('open')">Cancel</button>
        <button type="submit" class="btn btn-primary">Create Officer</button>
      </div>
    </form>
  </div>
</div>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
