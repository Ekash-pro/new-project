<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['admin']);

$pageTitle = 'Notifications & Automated Alert Rules';
$activeNav = 'notifications';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $action = (string)($_POST['form_action'] ?? '');

    if ($action === 'save_rules') {
        $enabledIds = array_map('intval', (array)($_POST['enabled'] ?? []));
        $emailIds = array_map('intval', (array)($_POST['email_enabled'] ?? []));
        $thresholds = $_POST['threshold'] ?? [];

        foreach ($pdo->query('SELECT id FROM notification_rules')->fetchAll(PDO::FETCH_COLUMN) as $rid) {
            $rid = (int)$rid;
            $thr = isset($thresholds[$rid]) && $thresholds[$rid] !== '' ? (int)$thresholds[$rid] : null;
            $pdo->prepare('UPDATE notification_rules SET is_enabled = ?, email_enabled = ?, threshold_value = ? WHERE id = ?')
                ->execute([in_array($rid, $enabledIds, true) ? 1 : 0, in_array($rid, $emailIds, true) ? 1 : 0, $thr, $rid]);
        }
        log_audit($pdo, (int)$currentUser['id'], 'ALERT_RULES_UPDATED', 'settings', 'notification_rules', 'Updated automated alert thresholds', 'success');
        set_flash('success', 'Automated alert rules updated.');
        redirect('admin/notifications.php');
    } elseif ($action === 'run_alerts') {
        $res = run_automated_alerts($pdo);
        log_audit($pdo, (int)$currentUser['id'], 'ALERTS_EVALUATED', 'notifications', 'batch', 'Dispatched: ' . (empty($res) ? 'none' : implode(', ', $res)), 'success');
        set_flash('success', empty($res) ? 'Alert check completed (no new alerts due).' : 'Alerts dispatched: ' . implode(', ', $res));
        redirect('admin/notifications.php');
    }
}

$rules = $pdo->query('SELECT * FROM notification_rules ORDER BY id ASC')->fetchAll();

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="card" style="margin-bottom:1.5rem;">
  <div class="card-header">
    <div>
      <h2 class="card-title">Automated Alert Rules &amp; Thresholds</h2>
      <p class="card-subtitle">Configure deduplicated alerts triggered by election lifecycle events or cron execution (<code>database/cron_alerts.php</code>).</p>
    </div>
    <form method="POST">
      <?= csrf_field() ?>
      <input type="hidden" name="form_action" value="run_alerts">
      <button type="submit" class="btn btn-outline btn-sm">Run Alert Sweep Now</button>
    </form>
  </div>

  <form method="POST">
    <?= csrf_field() ?>
    <input type="hidden" name="form_action" value="save_rules">
    <div class="table-responsive">
      <table class="table">
        <thead><tr><th>Rule</th><th>Threshold</th><th>In-App Enabled</th><th>Email (if SMTP configured)</th></tr></thead>
        <tbody>
          <?php foreach ($rules as $r): $rid = (int)$r['id']; ?>
            <tr>
              <td><strong><?= e($r['rule_name']) ?></strong><br><small style="color:var(--vc-muted);"><code><?= e($r['rule_key']) ?></code></small></td>
              <td style="width:140px;">
                <?php if ($r['threshold_value'] !== null): ?>
                  <input class="form-control" type="number" name="threshold[<?= $rid ?>]" value="<?= (int)$r['threshold_value'] ?>">
                <?php else: ?>
                  <span style="color:var(--vc-muted);">Event-based</span>
                <?php endif; ?>
              </td>
              <td><input type="checkbox" name="enabled[]" value="<?= $rid ?>" <?= (int)$r['is_enabled'] === 1 ? 'checked' : '' ?>></td>
              <td><input type="checkbox" name="email_enabled[]" value="<?= $rid ?>" <?= (int)$r['email_enabled'] === 1 ? 'checked' : '' ?>></td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
    <div style="display:flex;justify-content:flex-end;margin-top:0.85rem;">
      <button type="submit" class="btn btn-primary">Save Alert Rules</button>
    </div>
  </form>
</div>
<?php
include dirname(__DIR__) . '/includes/views/notifications_view.php';
include dirname(__DIR__) . '/includes/footer.php';
