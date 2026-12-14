<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['admin']);

$pageTitle = 'Analytics & Reports';
$activeNav = 'analytics';

$fFrom = trim((string)($_GET['from'] ?? ''));
$fTo = trim((string)($_GET['to'] ?? ''));
$fElection = (int)($_GET['election_id'] ?? 0);
$fDept = (int)($_GET['department_id'] ?? 0);
$fClass = trim((string)($_GET['class_group'] ?? ''));
$fStatus = trim((string)($_GET['status'] ?? ''));

$where = ['1=1'];
$params = [];
if ($fFrom !== '') {
    $where[] = 'e.start_at >= ?';
    $params[] = $fFrom . ' 00:00:00';
}
if ($fTo !== '') {
    $where[] = 'e.end_at <= ?';
    $params[] = $fTo . ' 23:59:59';
}
if ($fElection > 0) {
    $where[] = 'e.id = ?';
    $params[] = $fElection;
}
if ($fDept > 0) {
    $where[] = '(e.eligible_department_id = ? OR e.eligible_department_id IS NULL)';
    $params[] = $fDept;
}
if ($fStatus !== '') {
    $where[] = 'e.status = ?';
    $params[] = $fStatus;
}

$whereSql = implode(' AND ', $where);
$elStmt = $pdo->prepare("
    SELECT e.*,
           (SELECT COUNT(*) FROM election_voter_eligibility eve WHERE eve.election_id = e.id AND eve.is_eligible = 1) AS eligible_count,
           (SELECT COUNT(*) FROM voter_participation vp WHERE vp.election_id = e.id) AS part_count
    FROM elections e
    WHERE $whereSql
    ORDER BY e.start_at DESC
");
$elStmt->execute($params);
$electionRows = $elStmt->fetchAll();

// Department-wise turnout
$deptSql = "
    SELECT d.name AS dept_name,
           COUNT(DISTINCT u.id) AS total_voters,
           COUNT(DISTINCT vp.id) AS total_votes
    FROM departments d
    LEFT JOIN users u ON u.department_id = d.id AND u.role_id = (SELECT id FROM roles WHERE slug='voter' LIMIT 1)
    LEFT JOIN voter_participation vp ON vp.user_id = u.id
    " . ($fDept > 0 ? 'WHERE d.id = ' . $fDept : '') . "
    GROUP BY d.id, d.name
    ORDER BY total_voters DESC
";
$deptTurnout = $pdo->query($deptSql)->fetchAll();

// Class-wise turnout
$classParams = [];
$classSql = "
    SELECT COALESCE(NULLIF(u.class_group,''), 'Unassigned') AS class_label,
           COUNT(DISTINCT u.id) AS voters,
           COUNT(DISTINCT vp.id) AS votes
    FROM users u
    INNER JOIN roles r ON r.id = u.role_id
    LEFT JOIN voter_participation vp ON vp.user_id = u.id
    WHERE r.slug = 'voter'
";
if ($fClass !== '') {
    $classSql .= ' AND u.class_group LIKE ?';
    $classParams[] = "%$fClass%";
}
$classSql .= ' GROUP BY class_label ORDER BY voters DESC LIMIT 10';
$cStmt = $pdo->prepare($classSql);
$cStmt->execute($classParams);
$classTurnout = $cStmt->fetchAll();

// Published candidate performance
$candPerf = $pdo->query("
    SELECT e.election_code, cp.full_name, er.vote_count, er.vote_percentage, er.is_winner
    FROM election_results er
    INNER JOIN elections e ON e.id = er.election_id
    INNER JOIN candidate_profiles cp ON cp.id = er.candidate_id
    WHERE e.results_published = 1
    ORDER BY e.results_published_at DESC, er.rank_order ASC
    LIMIT 12
")->fetchAll();

$totalEligibleSum = array_sum(array_map(fn($r) => (int)$r['eligible_count'], $electionRows));
$totalPartSum = array_sum(array_map(fn($r) => (int)$r['part_count'], $electionRows));
$avgTurnout = $totalEligibleSum > 0 ? round(($totalPartSum / $totalEligibleSum) * 100, 1) : 0.0;
$completedCount = count(array_filter($electionRows, fn($r) => $r['status'] === 'completed'));

$allElections = $pdo->query('SELECT id, election_code, title FROM elections ORDER BY start_at DESC')->fetchAll();
$departments = $pdo->query('SELECT id, name FROM departments WHERE is_active = 1 ORDER BY name')->fetchAll();

$exportQuery = http_build_query([
    'scope' => 'analytics',
    'election_id' => $fElection,
    'department_id' => $fDept,
    'status' => $fStatus,
]);

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Analytics &amp; Report Generation</h1>
    <p class="card-subtitle">Privacy-preserving institutional turnout, demographic participation, and exportable reports.</p>
  </div>
  <div class="no-print" style="display:flex;gap:0.65rem;flex-wrap:wrap;">
    <button type="button" class="btn btn-outline" onclick="window.print()"><i data-lucide="printer"></i> Print / Save PDF</button>
    <a href="<?= e(url('api/export.php?' . $exportQuery)) ?>" class="btn btn-primary"><i data-lucide="download"></i> Export CSV</a>
  </div>
</div>

<!-- Filters -->
<form method="GET" class="card no-print" style="margin-bottom:1.25rem;padding:1rem 1.25rem;">
  <div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));align-items:end;">
    <div class="form-group" style="margin:0;"><label class="form-label">From Date</label><input class="form-control" type="date" name="from" value="<?= e($fFrom) ?>"></div>
    <div class="form-group" style="margin:0;"><label class="form-label">To Date</label><input class="form-control" type="date" name="to" value="<?= e($fTo) ?>"></div>
    <div class="form-group" style="margin:0;">
      <label class="form-label">Election</label>
      <select class="form-select" name="election_id">
        <option value="0">All Elections</option>
        <?php foreach ($allElections as $ae): ?>
          <option value="<?= (int)$ae['id'] ?>" <?= $fElection === (int)$ae['id'] ? 'selected' : '' ?>><?= e($ae['election_code']) ?></option>
        <?php endforeach; ?>
      </select>
    </div>
    <div class="form-group" style="margin:0;">
      <label class="form-label">Department</label>
      <select class="form-select" name="department_id">
        <option value="0">All Departments</option>
        <?php foreach ($departments as $d): ?>
          <option value="<?= (int)$d['id'] ?>" <?= $fDept === (int)$d['id'] ? 'selected' : '' ?>><?= e($d['name']) ?></option>
        <?php endforeach; ?>
      </select>
    </div>
    <div class="form-group" style="margin:0;"><label class="form-label">Class / Group</label><input class="form-control" type="text" name="class_group" value="<?= e($fClass) ?>" placeholder="e.g. CS-2026"></div>
    <div class="form-group" style="margin:0;">
      <label class="form-label">Status</label>
      <select class="form-select" name="status">
        <option value="">All</option>
        <?php foreach (['active', 'scheduled', 'paused', 'completed', 'draft'] as $st): ?>
          <option value="<?= $st ?>" <?= $fStatus === $st ? 'selected' : '' ?>><?= ucfirst($st) ?></option>
        <?php endforeach; ?>
      </select>
    </div>
    <div style="display:flex;gap:0.5rem;">
      <button type="submit" class="btn btn-primary">Filter</button>
      <a href="<?= e(url('admin/analytics.php')) ?>" class="btn btn-outline">Reset</a>
    </div>
  </div>
</form>

<div class="stats-grid">
  <div class="stat-card"><div class="stat-label">Filtered Elections</div><div class="stat-value"><?= count($electionRows) ?></div></div>
  <div class="stat-card"><div class="stat-label">Total Participations</div><div class="stat-value"><?= number_format($totalPartSum) ?></div></div>
  <div class="stat-card"><div class="stat-label">Average Turnout</div><div class="stat-value"><?= $avgTurnout ?>%</div></div>
  <div class="stat-card"><div class="stat-label">Completed Elections</div><div class="stat-value"><?= $completedCount ?></div></div>
</div>

<div class="grid-2" style="margin-bottom:1.25rem;">
  <div class="card">
    <h2 class="card-title" style="margin-bottom:1rem;">Election-Wise Turnout (%)</h2>
    <div class="chart-box"><canvas id="anElectionChart"></canvas></div>
  </div>
  <div class="card">
    <h2 class="card-title" style="margin-bottom:1rem;">Department-Wise Turnout</h2>
    <div class="chart-box"><canvas id="anDeptChart"></canvas></div>
  </div>
</div>

<div class="grid-2">
  <div class="card">
    <h2 class="card-title" style="margin-bottom:1rem;">Class / Cohort Participation</h2>
    <div class="table-responsive">
      <table class="table">
        <thead><tr><th>Class / Group</th><th>Voters</th><th>Participations</th></tr></thead>
        <tbody>
          <?php foreach ($classTurnout as $ct): ?>
            <tr><td><strong><?= e($ct['class_label']) ?></strong></td><td><?= (int)$ct['voters'] ?></td><td><?= (int)$ct['votes'] ?></td></tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  </div>

  <div class="card">
    <h2 class="card-title" style="margin-bottom:1rem;">Published Candidate Performance</h2>
    <div class="table-responsive">
      <table class="table">
        <thead><tr><th>Election</th><th>Candidate</th><th>Votes</th><th>Share</th></tr></thead>
        <tbody>
          <?php foreach ($candPerf as $cp): ?>
            <tr>
              <td><code><?= e($cp['election_code']) ?></code></td>
              <td><strong><?= e($cp['full_name']) ?></strong> <?= (int)$cp['is_winner'] === 1 ? '<span class="badge badge-success">Winner</span>' : '' ?></td>
              <td><?= (int)$cp['vote_count'] ?></td>
              <td><?= e((string)$cp['vote_percentage']) ?>%</td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  </div>
</div>

<script>
document.addEventListener('DOMContentLoaded', () => {
  const elRows = <?= json_encode($electionRows) ?>;
  const deptRows = <?= json_encode($deptTurnout) ?>;
  if (window.Chart) {
    new Chart(document.getElementById('anElectionChart'), {
      type: 'bar',
      data: {
        labels: elRows.map(r => r.election_code),
        datasets: [{
          label: 'Turnout %',
          data: elRows.map(r => r.eligible_count > 0 ? Number(((r.part_count / r.eligible_count) * 100).toFixed(1)) : 0),
          backgroundColor: '#4F46E5',
          borderRadius: 6
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, max: 100 } } }
    });

    new Chart(document.getElementById('anDeptChart'), {
      type: 'bar',
      data: {
        labels: deptRows.map(d => d.dept_name),
        datasets: [
          { label: 'Voters', data: deptRows.map(d => Number(d.total_voters)), backgroundColor: '#CBD5E1', borderRadius: 6 },
          { label: 'Votes Cast', data: deptRows.map(d => Number(d.total_votes)), backgroundColor: '#3B82F6', borderRadius: 6 }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
    });
  }
});
</script>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
