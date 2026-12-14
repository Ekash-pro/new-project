<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['admin']);

$pageTitle = 'Audit Trail';
$activeNav = 'audit-logs';

$actionFilter = trim((string)($_GET['action_type'] ?? ''));
$statusFilter = trim((string)($_GET['status'] ?? ''));

$sql = "
    SELECT a.*, u.full_name, u.user_code
    FROM audit_logs a
    LEFT JOIN users u ON u.id = a.user_id
    WHERE 1=1
";
$params = [];
if ($actionFilter !== '') {
    $sql .= ' AND a.action_type = ?';
    $params[] = $actionFilter;
}
if ($statusFilter !== '') {
    $sql .= ' AND a.status = ?';
    $params[] = $statusFilter;
}
$sql .= ' ORDER BY a.created_at DESC LIMIT 200';
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$logs = $stmt->fetchAll();

$actionTypes = $pdo->query('SELECT DISTINCT action_type FROM audit_logs ORDER BY action_type ASC')->fetchAll(PDO::FETCH_COLUMN);

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">System Audit Trail</h1>
    <p class="card-subtitle">Append-only administrative &amp; security log. Passwords, session secrets, biometric data, and ballot selections are never recorded.</p>
  </div>
</div>

<form method="GET" class="card" style="margin-bottom:1.25rem;padding:1rem 1.25rem;">
  <div style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:flex-end;">
    <div style="min-width:220px;">
      <label class="form-label">Action Type</label>
      <select class="form-select" name="action_type">
        <option value="">All Actions</option>
        <?php foreach ($actionTypes as $at): ?>
          <option value="<?= e($at) ?>" <?= $actionFilter === $at ? 'selected' : '' ?>><?= e($at) ?></option>
        <?php endforeach; ?>
      </select>
    </div>
    <div style="min-width:150px;">
      <label class="form-label">Status</label>
      <select class="form-select" name="status">
        <option value="">All</option>
        <?php foreach (['success', 'warning', 'failure'] as $st): ?>
          <option value="<?= $st ?>" <?= $statusFilter === $st ? 'selected' : '' ?>><?= ucfirst($st) ?></option>
        <?php endforeach; ?>
      </select>
    </div>
    <button type="submit" class="btn btn-primary">Filter Logs</button>
    <a href="<?= e(url('admin/audit-logs.php')) ?>" class="btn btn-outline">Reset</a>
  </div>
</form>

<div class="card">
  <div class="table-responsive">
    <table class="table" data-searchable>
      <thead>
        <tr><th>Log ID</th><th>Timestamp</th><th>User</th><th>Action Type</th><th>Entity</th><th>IP</th><th>Details</th><th>Status</th></tr>
      </thead>
      <tbody>
        <?php foreach ($logs as $l): ?>
          <tr>
            <td>#<?= (int)$l['id'] ?></td>
            <td style="white-space:nowrap;"><?= e(format_datetime($l['created_at'], 'M j, Y H:i:s')) ?></td>
            <td><?= e($l['full_name'] ?? 'Guest/System') ?><br><small style="color:var(--vc-muted);"><?= e($l['user_code'] ?? '') ?></small></td>
            <td><code><?= e($l['action_type']) ?></code></td>
            <td><?= e(($l['entity_type'] ?? '—') . ($l['entity_id'] ? ' #' . $l['entity_id'] : '')) ?></td>
            <td><code><?= e($l['ip_address'] ?? '—') ?></code></td>
            <td><?= e($l['details'] ?? '—') ?></td>
            <td><span class="badge <?= status_badge_class($l['status']) ?>"><?= e($l['status']) ?></span></td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
</div>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
