<?php
/**
 * Shared Role-Aware Results Dashboard View
 * Expects $currentUser and $pdo to be loaded.
 */
declare(strict_types=1);

$isAdmin = ($currentUser['role_slug'] === 'admin');
$isOfficer = ($currentUser['role_slug'] === 'election_officer');

if ($isAdmin) {
    $elections = $pdo->query("
        SELECT e.*
        FROM elections e
        WHERE e.status IN ('completed', 'archived') OR e.results_published = 1
        ORDER BY e.end_at DESC
    ")->fetchAll();
} else {
    $elections = $pdo->query("
        SELECT e.*
        FROM elections e
        WHERE e.results_published = 1
          AND (e.results_release_at IS NULL OR e.results_release_at <= NOW())
        ORDER BY e.results_published_at DESC, e.end_at DESC
    ")->fetchAll();
}

$selectedId = (int)($_GET['election_id'] ?? ($elections[0]['id'] ?? 0));
$selected = null;
foreach ($elections as $el) {
    if ((int)$el['id'] === $selectedId) {
        $selected = $el;
        break;
    }
}

$results = [];
$summary = ['eligible' => 0, 'participated' => 0, 'valid_ballots' => 0, 'invalid_ballots' => 0, 'turnout' => 0.0];

if ($selected) {
    $eid = (int)$selected['id'];
    $summary['eligible'] = (int)$pdo->query("SELECT COUNT(*) FROM election_voter_eligibility WHERE election_id = $eid AND is_eligible = 1")->fetchColumn();
    $summary['participated'] = (int)$pdo->query("SELECT COUNT(*) FROM voter_participation WHERE election_id = $eid")->fetchColumn();
    $summary['valid_ballots'] = (int)$pdo->query("SELECT COUNT(*) FROM ballots WHERE election_id = $eid AND is_valid = 1")->fetchColumn();
    $summary['invalid_ballots'] = (int)$pdo->query("SELECT COUNT(*) FROM ballots WHERE election_id = $eid AND is_valid = 0")->fetchColumn();
    $summary['turnout'] = $summary['eligible'] > 0 ? round(($summary['participated'] / $summary['eligible']) * 100, 1) : 0.0;

    if ((int)$selected['results_published'] === 1) {
        $rStmt = $pdo->prepare("
            SELECT er.*, cp.full_name, cp.candidate_code, cp.position_title, cp.photo_path, d.name AS dept_name
            FROM election_results er
            INNER JOIN candidate_profiles cp ON cp.id = er.candidate_id
            LEFT JOIN departments d ON d.id = cp.department_id
            WHERE er.election_id = ?
            ORDER BY er.rank_order ASC
        ");
        $rStmt->execute([$eid]);
        $results = $rStmt->fetchAll();
    }
}
?>
<div class="page-header">
  <div>
    <h1 class="page-title">Election Results</h1>
    <p class="card-subtitle">Verified institutional tallies released according to official publication policy.</p>
  </div>
  <div class="no-print" style="display:flex;gap:0.65rem;flex-wrap:wrap;">
    <?php if ($selected && (int)$selected['results_published'] === 1): ?>
      <button type="button" class="btn btn-outline" onclick="window.print()">
        <i data-lucide="printer"></i> Print Report
      </button>
      <?php if ($isAdmin || $isOfficer): ?>
        <a href="<?= e(url('api/export.php?scope=results&election_id=' . (int)$selected['id'])) ?>" class="btn btn-primary">
          <i data-lucide="download"></i> Export CSV
        </a>
      <?php endif; ?>
    <?php endif; ?>
  </div>
</div>

<?php if (empty($elections)): ?>
  <div class="card empty-state">
    <div class="icon-box"><i data-lucide="award"></i></div>
    <h3>No Published Results Available Yet</h3>
    <p>Results appear here only after an election closes and official publication is authorized.</p>
  </div>
<?php else: ?>
  <form method="GET" class="card no-print" style="margin-bottom:1.25rem;padding:0.95rem 1.25rem;">
    <div style="display:flex;gap:0.75rem;align-items:center;flex-wrap:wrap;">
      <label class="form-label" for="resElectionSelect" style="margin:0;">Select Election:</label>
      <select id="resElectionSelect" name="election_id" class="form-select" style="max-width:460px;" onchange="this.form.submit()">
        <?php foreach ($elections as $el): ?>
          <option value="<?= (int)$el['id'] ?>" <?= (int)$el['id'] === $selectedId ? 'selected' : '' ?>>
            <?= e($el['election_code'] . ' — ' . $el['title']) ?>
          </option>
        <?php endforeach; ?>
      </select>
    </div>
  </form>

  <?php if ($selected): ?>
    <?php if ((int)$selected['results_published'] === 0): ?>
      <div class="card empty-state">
        <h3>Results Pending Official Publication</h3>
        <p>This election is <strong><?= e($selected['status']) ?></strong> and results have not been published yet.</p>
        <?php if ($isAdmin && $selected['status'] === 'completed'): ?>
          <button type="button" class="btn btn-success" id="publishNowBtn" data-id="<?= (int)$selected['id'] ?>">Publish &amp; Lock Official Results Now</button>
          <script>
          document.getElementById('publishNowBtn')?.addEventListener('click', async (e) => {
            const ok = await VoteChain.confirmDialog({
              title: 'Publish & Lock Official Results',
              message: 'Publishing finalizes the tally and locks results against modification. Continue?',
              confirmText: 'Publish Results'
            });
            if (!ok) return;
            try {
              const res = await VoteChain.apiFetch('<?= e(url('api/elections.php')) ?>', {
                method: 'POST',
                body: JSON.stringify({ election_id: Number(e.target.dataset.id), action: 'publish_results' })
              });
              VoteChain.showToast(res.message, 'success');
              setTimeout(() => location.reload(), 650);
            } catch (err) {
              VoteChain.showToast(err.message, 'error');
            }
          });
          </script>
        <?php endif; ?>
      </div>
    <?php else: ?>
      <div class="card" style="margin-bottom:1.25rem;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:1rem;">
          <div>
            <span class="badge badge-success" style="margin-bottom:0.5rem;">Official Published Results</span>
            <h2 style="margin:0;"><?= e($selected['title']) ?></h2>
            <p class="card-subtitle">
              <?= e($selected['election_code']) ?> &middot; Published <?= e(format_datetime($selected['results_published_at'])) ?>
            </p>
          </div>
          <?php
            $winners = array_filter($results, fn($r) => (int)$r['is_winner'] === 1);
            if (!empty($winners)):
              $winnerNames = implode(', ', array_map(fn($w) => $w['full_name'], $winners));
          ?>
            <div style="background:var(--vc-success-soft);border:1px solid #86EFAC;border-radius:12px;padding:0.8rem 1.15rem;">
              <div style="font-size:0.75rem;font-weight:700;text-transform:uppercase;color:#15803D;">Certified Winner</div>
              <div style="font-size:1.1rem;font-weight:800;color:#14532D;"><?= e($winnerNames) ?></div>
            </div>
          <?php endif; ?>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card"><div class="stat-label">Eligible Voters</div><div class="stat-value"><?= number_format($summary['eligible']) ?></div></div>
        <div class="stat-card"><div class="stat-label">Valid Ballots</div><div class="stat-value"><?= number_format($summary['valid_ballots']) ?></div></div>
        <div class="stat-card"><div class="stat-label">Turnout</div><div class="stat-value"><?= $summary['turnout'] ?>%</div></div>
        <div class="stat-card"><div class="stat-label">Invalid / Rejected</div><div class="stat-value"><?= number_format($summary['invalid_ballots']) ?></div></div>
      </div>

      <div class="grid-2" style="margin-bottom:1.25rem;">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:1rem;">Vote Distribution (Bar Chart)</h3>
          <div class="chart-box"><canvas id="resultsBarChart"></canvas></div>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:1rem;">Vote Share (Doughnut)</h3>
          <div class="chart-box"><canvas id="resultsDoughnutChart"></canvas></div>
        </div>
      </div>

      <div class="card">
        <h3 class="card-title" style="margin-bottom:1rem;">Candidate-Wise Tally</h3>
        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr><th>Rank</th><th>Candidate</th><th>Department</th><th>Votes</th><th>Share</th><th>Outcome</th></tr>
            </thead>
            <tbody>
              <?php foreach ($results as $r): ?>
                <tr>
                  <td><strong>#<?= (int)$r['rank_order'] ?></strong></td>
                  <td>
                    <strong><?= e($r['full_name']) ?></strong><br>
                    <small style="color:var(--vc-muted);"><?= e($r['candidate_code']) ?> &middot; <?= e($r['position_title']) ?></small>
                  </td>
                  <td><?= e($r['dept_name'] ?? 'General') ?></td>
                  <td><strong><?= number_format((int)$r['vote_count']) ?></strong></td>
                  <td><?= e((string)$r['vote_percentage']) ?>%</td>
                  <td>
                    <?php if ((int)$r['is_winner'] === 1): ?>
                      <span class="badge badge-success">Winner</span>
                    <?php else: ?>
                      <span class="badge badge-neutral">Candidate</span>
                    <?php endif; ?>
                  </td>
                </tr>
              <?php endforeach; ?>
            </tbody>
          </table>
        </div>
      </div>

      <script>
      document.addEventListener('DOMContentLoaded', () => {
        const resData = <?= json_encode($results) ?>;
        const palette = ['#4F46E5', '#3B82F6', '#16A34A', '#F59E0B', '#0EA5E9', '#8B5CF6'];
        if (window.Chart && resData.length) {
          new Chart(document.getElementById('resultsBarChart'), {
            type: 'bar',
            data: {
              labels: resData.map(r => r.full_name),
              datasets: [{
                label: 'Votes',
                data: resData.map(r => Number(r.vote_count)),
                backgroundColor: resData.map((_, i) => palette[i % palette.length]),
                borderRadius: 6
              }]
            },
            options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
          });

          new Chart(document.getElementById('resultsDoughnutChart'), {
            type: 'doughnut',
            data: {
              labels: resData.map(r => r.full_name),
              datasets: [{
                data: resData.map(r => Number(r.vote_count)),
                backgroundColor: resData.map((_, i) => palette[i % palette.length]),
                borderWidth: 2
              }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
          });
        }
      });
      </script>
    <?php endif; ?>
  <?php endif; ?>
<?php endif; ?>
