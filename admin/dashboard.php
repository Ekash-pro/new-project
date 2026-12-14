<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['admin']);

$pageTitle = 'Admin Overview';
$activeNav = 'dashboard';

// Real MySQL Dashboard Statistics
$totalVoters = (int)$pdo->query("SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.slug = 'voter'")->fetchColumn();
$totalElections = (int)$pdo->query("SELECT COUNT(*) FROM elections WHERE status <> 'archived'")->fetchColumn();
$activeElections = (int)$pdo->query("SELECT COUNT(*) FROM elections WHERE status = 'active'")->fetchColumn();
$completedElections = (int)$pdo->query("SELECT COUNT(*) FROM elections WHERE status = 'completed'")->fetchColumn();
$totalCandidates = (int)$pdo->query("SELECT COUNT(*) FROM candidate_profiles")->fetchColumn();

$eligTotal = (int)$pdo->query("SELECT COUNT(*) FROM election_voter_eligibility WHERE is_eligible = 1")->fetchColumn();
$partTotal = (int)$pdo->query("SELECT COUNT(*) FROM voter_participation")->fetchColumn();
$overallTurnout = $eligTotal > 0 ? round(($partTotal / $eligTotal) * 100, 1) : 0.0;

// Election turnout chart data
$turnoutSeries = $pdo->query("
    SELECT e.election_code, e.title,
           (SELECT COUNT(*) FROM election_voter_eligibility eve WHERE eve.election_id = e.id AND eve.is_eligible = 1) AS eligible,
           (SELECT COUNT(*) FROM voter_participation vp WHERE vp.election_id = e.id) AS participated
    FROM elections e
    WHERE e.status <> 'archived'
    ORDER BY e.start_at DESC
    LIMIT 6
")->fetchAll();

// Department voter distribution
$deptSeries = $pdo->query("
    SELECT d.name,
           COUNT(DISTINCT vp_u.id) AS voters,
           COUNT(DISTINCT vpart.id) AS participations
    FROM departments d
    LEFT JOIN voter_profiles vp_u ON vp_u.department_id = d.id
    LEFT JOIN voter_participation vpart ON vpart.user_id = vp_u.user_id
    GROUP BY d.id, d.name
    ORDER BY voters DESC
")->fetchAll();

// Active & Upcoming Elections
$activeList = $pdo->query("
    SELECT e.*,
           (SELECT COUNT(*) FROM election_voter_eligibility eve WHERE eve.election_id = e.id AND eve.is_eligible = 1) AS eligible,
           (SELECT COUNT(*) FROM voter_participation vp WHERE vp.election_id = e.id) AS participated
    FROM elections e
    WHERE e.status IN ('active', 'paused')
    ORDER BY e.end_at ASC
    LIMIT 4
")->fetchAll();

$upcomingList = $pdo->query("
    SELECT e.*,
           (SELECT COUNT(*) FROM election_candidates ec WHERE ec.election_id = e.id) AS cand_count
    FROM elections e
    WHERE e.status IN ('scheduled', 'draft')
    ORDER BY e.start_at ASC
    LIMIT 5
")->fetchAll();

// Recent Audit Activity
$recentActivity = $pdo->query("
    SELECT a.*, u.full_name, u.user_code
    FROM audit_logs a
    LEFT JOIN users u ON u.id = a.user_id
    ORDER BY a.created_at DESC
    LIMIT 8
")->fetchAll();

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Administrative Overview</h1>
    <p class="card-subtitle">Real-time institutional voting governance, turnout metrics, and audit activity.</p>
  </div>
  <div style="display:flex;gap:0.65rem;flex-wrap:wrap;">
    <a href="<?= e(url('admin/create-election.php')) ?>" class="btn btn-primary">
      <i data-lucide="plus"></i> Create Election
    </a>
    <a href="<?= e(url('admin/voters.php')) ?>" class="btn btn-outline">
      <i data-lucide="user-plus"></i> Manage Voters
    </a>
    <a href="<?= e(url('admin/monitoring.php')) ?>" class="btn btn-outline">
      <i data-lucide="activity"></i> Live Monitor
    </a>
  </div>
</div>

<!-- Statistic Cards -->
<div class="stats-grid">
  <div class="stat-card">
    <div class="stat-top">
      <span class="stat-label">Registered Voters</span>
      <i data-lucide="users" style="width:18px;height:18px;color:var(--vc-indigo);"></i>
    </div>
    <div class="stat-value"><?= number_format($totalVoters) ?></div>
    <div class="stat-meta">Verified &amp; pending institutional voters</div>
  </div>

  <div class="stat-card">
    <div class="stat-top">
      <span class="stat-label">Total Elections</span>
      <i data-lucide="vote" style="width:18px;height:18px;color:var(--vc-blue);"></i>
    </div>
    <div class="stat-value"><?= number_format($totalElections) ?></div>
    <div class="stat-meta"><?= $activeElections ?> active &middot; <?= $completedElections ?> completed</div>
  </div>

  <div class="stat-card">
    <div class="stat-top">
      <span class="stat-label">Active Elections</span>
      <span class="live-dot"></span>
    </div>
    <div class="stat-value"><?= number_format($activeElections) ?></div>
    <div class="stat-meta">Currently accepting ballots</div>
  </div>

  <div class="stat-card">
    <div class="stat-top">
      <span class="stat-label">Completed Elections</span>
      <i data-lucide="check-circle-2" style="width:18px;height:18px;color:var(--vc-success);"></i>
    </div>
    <div class="stat-value"><?= number_format($completedElections) ?></div>
    <div class="stat-meta">Closed &amp; archived cycles</div>
  </div>

  <div class="stat-card">
    <div class="stat-top">
      <span class="stat-label">Total Candidates</span>
      <i data-lucide="user-check" style="width:18px;height:18px;color:var(--vc-warning);"></i>
    </div>
    <div class="stat-value"><?= number_format($totalCandidates) ?></div>
    <div class="stat-meta">Across institutional nominations</div>
  </div>

  <div class="stat-card">
    <div class="stat-top">
      <span class="stat-label">Overall Turnout</span>
      <i data-lucide="trending-up" style="width:18px;height:18px;color:var(--vc-success);"></i>
    </div>
    <div class="stat-value"><?= $overallTurnout ?>%</div>
    <div class="stat-meta"><?= number_format($partTotal) ?> of <?= number_format($eligTotal) ?> eligible assignments</div>
  </div>
</div>

<!-- Charts Row -->
<div class="grid-2" style="margin-bottom:1.5rem;">
  <div class="card">
    <div class="card-header">
      <div>
        <h2 class="card-title">Election Participation Activity</h2>
        <p class="card-subtitle">Eligible vs. participated voters across recent elections</p>
      </div>
    </div>
    <div class="chart-box">
      <canvas id="electionActivityChart"></canvas>
    </div>
  </div>

  <div class="card">
    <div class="card-header">
      <div>
        <h2 class="card-title">Department Voter Participation</h2>
        <p class="card-subtitle">Registered voters and ballots cast per department</p>
      </div>
    </div>
    <div class="chart-box">
      <canvas id="deptParticipationChart"></canvas>
    </div>
  </div>
</div>

<!-- Active & Upcoming Elections -->
<div class="grid-2" style="margin-bottom:1.5rem;">
  <div class="card">
    <div class="card-header">
      <h2 class="card-title">Active Election Status</h2>
      <a href="<?= e(url('admin/monitoring.php')) ?>" class="btn btn-outline btn-sm">Open Monitor</a>
    </div>
    <?php if (empty($activeList)): ?>
      <div class="empty-state" style="padding:1.5rem;">
        <p>No elections are currently active.</p>
      </div>
    <?php else: ?>
      <div style="display:grid;gap:0.9rem;">
        <?php foreach ($activeList as $el):
          $elig = (int)$el['eligible'];
          $part = (int)$el['participated'];
          $pct = $elig > 0 ? round(($part / $elig) * 100, 1) : 0;
        ?>
          <div style="padding:1rem;border:1px solid var(--vc-border);border-radius:12px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;margin-bottom:0.5rem;">
              <div>
                <div style="font-weight:700;color:var(--vc-navy);"><?= e($el['title']) ?></div>
                <div style="font-size:0.78rem;color:var(--vc-muted);"><?= e($el['election_code']) ?> &middot; Ends <?= e(format_datetime($el['end_at'])) ?></div>
              </div>
              <span class="badge <?= status_badge_class($el['status']) ?>"><?= e($el['status']) ?></span>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:0.35rem;">
              <span>Turnout: <strong><?= $part ?>/<?= $elig ?></strong></span>
              <strong><?= $pct ?>%</strong>
            </div>
            <div class="progress-bar-wrap">
              <div class="progress-bar-fill" style="width:<?= min(100, $pct) ?>%;"></div>
            </div>
          </div>
        <?php endforeach; ?>
      </div>
    <?php endif; ?>
  </div>

  <div class="card">
    <div class="card-header">
      <h2 class="card-title">Upcoming &amp; Draft Elections</h2>
      <a href="<?= e(url('admin/elections.php')) ?>" class="btn btn-outline btn-sm">View All</a>
    </div>
    <?php if (empty($upcomingList)): ?>
      <div class="empty-state" style="padding:1.5rem;">
        <p>No upcoming or draft elections queued.</p>
      </div>
    <?php else: ?>
      <div class="table-responsive">
        <table class="table">
          <thead>
            <tr>
              <th>Election</th>
              <th>Starts</th>
              <th>Candidates</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <?php foreach ($upcomingList as $up): ?>
              <tr>
                <td>
                  <strong><?= e($up['title']) ?></strong><br>
                  <small style="color:var(--vc-muted);"><?= e($up['election_code']) ?></small>
                </td>
                <td><?= e(format_datetime($up['start_at'], 'M j, g:i A')) ?></td>
                <td><?= (int)$up['cand_count'] ?></td>
                <td><span class="badge <?= status_badge_class($up['status']) ?>"><?= e($up['status']) ?></span></td>
              </tr>
            <?php endforeach; ?>
          </tbody>
        </table>
      </div>
    <?php endif; ?>
  </div>
</div>

<!-- Recent Activity Table -->
<div class="card">
  <div class="card-header">
    <div>
      <h2 class="card-title">Recent Governance &amp; Audit Activity</h2>
      <p class="card-subtitle">Latest append-only events recorded across VoteChain</p>
    </div>
    <a href="<?= e(url('admin/audit-logs.php')) ?>" class="btn btn-outline btn-sm">Full Audit Trail</a>
  </div>
  <div class="table-responsive">
    <table class="table" data-searchable>
      <thead>
        <tr>
          <th>Timestamp</th>
          <th>Actor</th>
          <th>Action</th>
          <th>Details</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        <?php foreach ($recentActivity as $log): ?>
          <tr>
            <td style="white-space:nowrap;"><?= e(format_datetime($log['created_at'])) ?></td>
            <td><?= e($log['full_name'] ?? 'System') ?></td>
            <td><code><?= e($log['action_type']) ?></code></td>
            <td><?= e($log['details'] ?? '—') ?></td>
            <td><span class="badge <?= status_badge_class($log['status']) ?>"><?= e($log['status']) ?></span></td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
</div>

<script>
document.addEventListener('DOMContentLoaded', () => {
  const turnoutData = <?= json_encode($turnoutSeries) ?>;
  const deptData = <?= json_encode($deptSeries) ?>;

  if (window.Chart) {
    new Chart(document.getElementById('electionActivityChart'), {
      type: 'bar',
      data: {
        labels: turnoutData.map(r => r.election_code),
        datasets: [
          {
            label: 'Eligible Voters',
            data: turnoutData.map(r => Number(r.eligible)),
            backgroundColor: '#CBD5E1',
            borderRadius: 6
          },
          {
            label: 'Ballots Cast',
            data: turnoutData.map(r => Number(r.participated)),
            backgroundColor: '#4F46E5',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
      }
    });

    new Chart(document.getElementById('deptParticipationChart'), {
      type: 'line',
      data: {
        labels: deptData.map(d => d.name),
        datasets: [
          {
            label: 'Registered Voters',
            data: deptData.map(d => Number(d.voters)),
            borderColor: '#3B82F6',
            backgroundColor: 'rgba(59,130,246,0.12)',
            fill: true,
            tension: 0.35
          },
          {
            label: 'Participations',
            data: deptData.map(d => Number(d.participations)),
            borderColor: '#16A34A',
            backgroundColor: 'rgba(22,163,74,0.1)',
            fill: true,
            tension: 0.35
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
      }
    });
  }
});
</script>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
