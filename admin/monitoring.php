<?php
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['admin', 'election_officer']);

$pageTitle = 'Real-Time Election Monitoring';
$activeNav = 'monitoring';

if ($currentUser['role_slug'] === 'admin') {
    $elections = $pdo->query("SELECT id, election_code, title, status FROM elections WHERE status <> 'archived' ORDER BY FIELD(status,'active','paused','scheduled','completed','draft'), start_at DESC")->fetchAll();
} else {
    $stmt = $pdo->prepare("
        SELECT e.id, e.election_code, e.title, e.status
        FROM elections e
        INNER JOIN election_officers eo ON eo.election_id = e.id
        WHERE eo.officer_user_id = ? AND e.status <> 'archived'
        ORDER BY FIELD(e.status,'active','paused','scheduled','completed','draft'), e.start_at DESC
    ");
    $stmt->execute([(int)$currentUser['id']]);
    $elections = $stmt->fetchAll();
}

$selectedId = (int)($_GET['election_id'] ?? ($elections[0]['id'] ?? 0));

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <h1 class="page-title" style="display:flex;align-items:center;gap:0.6rem;">
      <span class="live-dot"></span> Real-Time Election Monitoring
    </h1>
    <p class="card-subtitle">Asynchronous live turnout polling every 5 seconds without page refresh. Candidate tallies remain sealed unless explicitly authorized.</p>
  </div>

  <?php if (!empty($elections)): ?>
    <form method="GET" style="display:flex;gap:0.5rem;align-items:center;">
      <select name="election_id" class="form-select" onchange="this.form.submit()" aria-label="Select election to monitor">
        <?php foreach ($elections as $el): ?>
          <option value="<?= (int)$el['id'] ?>" <?= $selectedId === (int)$el['id'] ? 'selected' : '' ?>>
            <?= e($el['election_code'] . ' — ' . $el['title'] . ' (' . ucfirst($el['status']) . ')') ?>
          </option>
        <?php endforeach; ?>
      </select>
    </form>
  <?php endif; ?>
</div>

<?php if ($selectedId <= 0): ?>
  <div class="card empty-state">
    <h3>No Elections Available to Monitor</h3>
    <p>Create or assign an election to begin live turnout tracking.</p>
  </div>
<?php else: ?>
  <div id="lowTurnoutAlert" class="alert alert-warning" style="display:none;">
    <i data-lucide="alert-triangle" style="width:18px;height:18px;"></i>
    <div id="lowTurnoutText">Turnout is currently below the configured election threshold.</div>
  </div>

  <div class="stats-grid">
    <div class="stat-card">
      <div class="stat-label">Election Status</div>
      <div class="stat-value" id="monStatus" style="font-size:1.35rem;text-transform:capitalize;">Loading...</div>
      <div class="stat-meta" id="monCode">—</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Eligible Voters</div>
      <div class="stat-value" id="monEligible">—</div>
      <div class="stat-meta">Verified eligible roster</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Participated</div>
      <div class="stat-value" id="monParticipated">—</div>
      <div class="stat-meta" id="monPending">— pending</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Turnout Percentage</div>
      <div class="stat-value" id="monTurnout">—%</div>
      <div class="progress-bar-wrap"><div class="progress-bar-fill" id="monProgressBar" style="width:0%;"></div></div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Time Remaining</div>
      <div class="stat-value" id="monCountdown" style="font-size:1.35rem;">—</div>
      <div class="stat-meta" id="monWindow">—</div>
    </div>
  </div>

  <div class="card" style="margin-bottom:1.25rem;">
    <div class="card-header">
      <div>
        <h2 class="card-title" id="monTitle">Participation Trend</h2>
        <p class="card-subtitle">Hourly ballot participation velocity (last updated <span id="monUpdated">—</span>)</p>
      </div>
    </div>
    <div class="chart-box">
      <canvas id="monTrendChart"></canvas>
    </div>
  </div>

  <div id="liveCountsPanel" class="card" style="display:none;">
    <div class="card-header">
      <h2 class="card-title">Authorized Live Candidate Count Preview</h2>
      <span class="badge badge-info">Admin Policy Enabled</span>
    </div>
    <div id="liveCountsBody"></div>
  </div>

  <script>
  document.addEventListener('DOMContentLoaded', () => {
    const electionId = <?= $selectedId ?>;
    let trendChart = null;
    let remainingSecs = 0;

    function formatDuration(secs) {
      if (secs <= 0) return 'Closed';
      const d = Math.floor(secs / 86400);
      const h = Math.floor((secs % 86400) / 3600);
      const m = Math.floor((secs % 3600) / 60);
      const s = secs % 60;
      return `${d}d ${String(h).padStart(2,'0')}h ${String(m).padStart(2,'0')}m ${String(s).padStart(2,'0')}s`;
    }

    setInterval(() => {
      if (remainingSecs > 0) {
        remainingSecs--;
        document.getElementById('monCountdown').textContent = formatDuration(remainingSecs);
      }
    }, 1000);

    async function poll() {
      try {
        const res = await VoteChain.apiFetch(`<?= e(url('api/monitoring.php')) ?>?election_id=${electionId}`);
        const d = res.data;
        document.getElementById('monStatus').textContent = d.election.status;
        document.getElementById('monCode').textContent = d.election.code;
        document.getElementById('monTitle').textContent = d.election.title;
        document.getElementById('monEligible').textContent = d.metrics.eligible;
        document.getElementById('monParticipated').textContent = d.metrics.participated;
        document.getElementById('monPending').textContent = `${d.metrics.pending} yet to vote`;
        document.getElementById('monTurnout').textContent = `${d.metrics.turnout_pct}%`;
        document.getElementById('monProgressBar').style.width = `${Math.min(100, d.metrics.turnout_pct)}%`;
        document.getElementById('monWindow').textContent = `Ends ${d.election.end_at}`;
        document.getElementById('monUpdated').textContent = d.server_time;
        remainingSecs = d.election.seconds_remaining;
        document.getElementById('monCountdown').textContent = formatDuration(remainingSecs);

        const warnBox = document.getElementById('lowTurnoutAlert');
        if (d.metrics.low_turnout_warning) {
          warnBox.style.display = 'flex';
          document.getElementById('lowTurnoutText').textContent =
            `Low turnout warning: ${d.metrics.turnout_pct}% is below the configured ${d.election.low_turnout_threshold}% threshold.`;
        } else {
          warnBox.style.display = 'none';
        }

        if (window.Chart) {
          const labels = d.trend.map(t => t.hour_bucket);
          const counts = d.trend.map(t => Number(t.votes));
          if (!trendChart) {
            trendChart = new Chart(document.getElementById('monTrendChart'), {
              type: 'line',
              data: {
                labels: labels.length ? labels : ['No ballots yet'],
                datasets: [{
                  label: 'Ballots Cast',
                  data: counts.length ? counts : [0],
                  borderColor: '#4F46E5',
                  backgroundColor: 'rgba(79,70,229,0.12)',
                  fill: true,
                  tension: 0.35
                }]
              },
              options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
              }
            });
          } else {
            trendChart.data.labels = labels.length ? labels : ['No ballots yet'];
            trendChart.data.datasets[0].data = counts.length ? counts : [0];
            trendChart.update('none');
          }
        }

        const livePanel = document.getElementById('liveCountsPanel');
        if (d.live_counts) {
          livePanel.style.display = 'block';
          document.getElementById('liveCountsBody').innerHTML = d.live_counts.map(c =>
            `<div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px solid var(--vc-border);">
               <strong>${c.full_name}</strong><span>${c.votes} vote(s)</span>
             </div>`
          ).join('');
        }
      } catch (err) {
        console.error(err);
      }
    }

    poll();
    setInterval(poll, 5000);
  });
  </script>
<?php endif; ?>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
