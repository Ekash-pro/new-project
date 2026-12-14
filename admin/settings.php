<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['admin']);

$pageTitle = 'System Settings';
$activeNav = 'settings';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $action = (string)($_POST['form_action'] ?? 'save_settings');

    if ($action === 'backup_export') {
        // Export non-credential SQL backup of schema tables
        $tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
        $dump = "-- VoteChain Logical Data Backup (" . date('c') . ")\nSET FOREIGN_KEY_CHECKS=0;\n";
        foreach ($tables as $t) {
            $rows = $pdo->query("SELECT * FROM `$t`")->fetchAll();
            $dump .= "\n-- Table: $t (" . count($rows) . " rows)\n";
            foreach ($rows as $row) {
                $cols = array_map(fn($c) => "`$c`", array_keys($row));
                $vals = array_map(fn($v) => $v === null ? 'NULL' : $pdo->quote((string)$v), array_values($row));
                $dump .= "INSERT INTO `$t` (" . implode(',', $cols) . ") VALUES (" . implode(',', $vals) . ");\n";
            }
        }
        $dump .= "SET FOREIGN_KEY_CHECKS=1;\n";
        set_setting($pdo, 'last_backup_at', date('Y-m-d H:i:s'), (int)$currentUser['id']);
        log_audit($pdo, (int)$currentUser['id'], 'DATABASE_BACKUP_EXPORTED', 'system', 'backup', 'Downloaded SQL data backup', 'success');
        header('Content-Type: application/sql; charset=utf-8');
        header('Content-Disposition: attachment; filename="votechain_backup_' . date('Ymd_His') . '.sql"');
        echo $dump;
        exit;
    }

    $submitted = $_POST['settings'] ?? [];
    $allowedMeta = [];
    foreach ($pdo->query('SELECT setting_key, value_type FROM system_settings')->fetchAll() as $row) {
        $allowedMeta[$row['setting_key']] = $row['value_type'];
    }

    foreach ($allowedMeta as $key => $type) {
        if ($type === 'boolean') {
            $val = isset($submitted[$key]) ? '1' : '0';
        } elseif (isset($submitted[$key])) {
            $val = trim((string)$submitted[$key]);
            if ($type === 'integer') {
                $val = (string)max(0, (int)$val);
            }
        } else {
            continue;
        }
        set_setting($pdo, $key, $val, (int)$currentUser['id']);
    }

    log_audit($pdo, (int)$currentUser['id'], 'SETTINGS_UPDATED', 'system', 'system_settings', 'Updated platform configuration settings', 'success');
    set_flash('success', 'System settings validated and saved.');
    redirect('admin/settings.php');
}

$grouped = get_all_settings($pdo);
$categoryTitles = [
    'general' => 'General Settings',
    'institution' => 'Institution Information',
    'branding' => 'Branding',
    'security' => 'Security Policies',
    'authentication' => 'Authentication & Biometrics',
    'notifications' => 'Notifications',
    'election_defaults' => 'Election Defaults',
    'result_publication' => 'Result Publication',
    'backup' => 'Backup Configuration',
];

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">System Settings</h1>
    <p class="card-subtitle">Configure institutional governance, security thresholds, defaults, and database backup policies.</p>
  </div>
  <form method="POST">
    <?= csrf_field() ?>
    <input type="hidden" name="form_action" value="backup_export">
    <button type="submit" class="btn btn-outline">
      <i data-lucide="database"></i> Download SQL Backup
    </button>
  </form>
</div>

<form method="POST">
  <?= csrf_field() ?>
  <input type="hidden" name="form_action" value="save_settings">
  <div class="grid-2">
    <?php foreach ($categoryTitles as $catKey => $catLabel):
      $items = $grouped[$catKey] ?? [];
      if (empty($items)) continue;
    ?>
      <div class="card">
        <h2 class="card-title" style="margin-bottom:1rem;"><?= e($catLabel) ?></h2>
        <?php foreach ($items as $item):
          $k = $item['setting_key'];
          $v = (string)($item['setting_value'] ?? '');
        ?>
          <div class="form-group">
            <?php if ($item['value_type'] === 'boolean'): ?>
              <label style="display:flex;align-items:center;gap:0.55rem;cursor:pointer;font-weight:600;color:var(--vc-navy);">
                <input type="checkbox" name="settings[<?= e($k) ?>]" value="1" <?= $v === '1' ? 'checked' : '' ?>>
                <?= e($item['description'] ?: $k) ?>
              </label>
            <?php else: ?>
              <label class="form-label" for="set_<?= e($k) ?>"><?= e($item['description'] ?: $k) ?></label>
              <input class="form-control"
                     id="set_<?= e($k) ?>"
                     type="<?= $item['value_type'] === 'integer' ? 'number' : 'text' ?>"
                     name="settings[<?= e($k) ?>]"
                     value="<?= e($v) ?>"
                     <?= $k === 'last_backup_at' ? 'readonly' : '' ?>>
            <?php endif; ?>
          </div>
        <?php endforeach; ?>
      </div>
    <?php endforeach; ?>
  </div>

  <div style="display:flex;justify-content:flex-end;margin-top:1.25rem;">
    <button type="submit" class="btn btn-primary btn-lg">Save All Settings</button>
  </div>
</form>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
