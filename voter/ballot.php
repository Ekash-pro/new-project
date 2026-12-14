<?php
/**
 * VoteChain Distraction-Free Voting Booth Interface
 */
require_once dirname(__DIR__) . '/includes/bootstrap.php';
$currentUser = require_role($pdo, ['voter']);

$electionId = (int)($_GET['election_id'] ?? 0);
$uid = (int)$currentUser['id'];

if ($electionId <= 0 || !voter_eligible_for_election($pdo, $uid, $electionId)) {
    set_flash('error', 'You are not eligible to access this ballot.');
    redirect('voter/elections.php');
}

// Check if already voted
$vpStmt = $pdo->prepare('SELECT receipt_code FROM voter_participation WHERE election_id = ? AND user_id = ? LIMIT 1');
$vpStmt->execute([$electionId, $uid]);
if ($vpStmt->fetch()) {
    redirect('voter/confirmation.php?election_id=' . $electionId);
}

$elStmt = $pdo->prepare('SELECT * FROM elections WHERE id = ? LIMIT 1');
$elStmt->execute([$electionId]);
$election = $elStmt->fetch();

if (!$election || $election['status'] !== 'active' || time() < strtotime($election['start_at']) || time() > strtotime($election['end_at'])) {
    set_flash('warning', 'This election is not currently open for voting.');
    redirect('voter/elections.php');
}

$cStmt = $pdo->prepare("
    SELECT cp.*, d.name AS dept_name
    FROM election_candidates ec
    INNER JOIN candidate_profiles cp ON cp.id = ec.candidate_id
    LEFT JOIN departments d ON d.id = cp.department_id
    WHERE ec.election_id = ? AND ec.status = 'active' AND cp.approval_status = 'approved'
    ORDER BY ec.ballot_order ASC, cp.full_name ASC
");
$cStmt->execute([$electionId]);
$candidates = $cStmt->fetchAll();

$pageTitle = 'Official Ballot';
$activeNav = 'elections';
$maxSel = max(1, (int)$election['max_selections']);

include dirname(__DIR__) . '/includes/header.php';
?>
<div class="page-header">
  <div>
    <span class="badge badge-info" style="margin-bottom:0.4rem;">Privacy-Preserving Ballot</span>
    <h1 class="page-title"><?= e($election['title']) ?></h1>
    <p class="card-subtitle"><?= e($election['election_code']) ?> &middot; Closes <?= e(format_datetime($election['end_at'])) ?></p>
  </div>
  <a href="<?= e(url('voter/elections.php')) ?>" class="btn btn-outline">Exit Ballot</a>
</div>

<div class="alert alert-info" style="margin-bottom:1.25rem;">
  <i data-lucide="shield-check" style="width:20px;height:20px;flex-shrink:0;"></i>
  <div>
    <strong>Instructions:</strong> <?= e($election['instructions'] ?: 'Select your preferred candidate(s) below.') ?>
    Select up to <strong><?= $maxSel ?></strong> candidate<?= $maxSel > 1 ? 's' : '' ?>.
    Your ballot selections are stored anonymously without any link to your Voter ID.
  </div>
</div>

<!-- Step 1: Selection Screen -->
<div id="ballotSelectStep">
  <div class="candidates-grid" style="margin-bottom:1.5rem;">
    <?php foreach ($candidates as $cand): $cid = (int)$cand['id']; ?>
      <label class="candidate-card" data-cid="<?= $cid ?>" style="cursor:pointer;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.75rem;">
          <div style="display:flex;gap:0.85rem;align-items:center;">
            <?php if (!empty($cand['photo_path'])): ?>
              <img src="<?= e(url($cand['photo_path'])) ?>" alt="<?= e($cand['full_name']) ?>" class="candidate-avatar">
            <?php else: ?>
              <div class="candidate-avatar"><?= e(strtoupper(substr($cand['full_name'], 0, 1))) ?></div>
            <?php endif; ?>
            <div>
              <strong style="font-size:1.05rem;color:var(--vc-navy);display:block;"><?= e($cand['full_name']) ?></strong>
              <span style="font-size:0.82rem;color:var(--vc-indigo);font-weight:600;"><?= e($cand['position_title']) ?></span><br>
              <small style="color:var(--vc-muted);"><?= e($cand['dept_name'] ?? 'General') ?></small>
            </div>
          </div>
          <input type="<?= $maxSel === 1 ? 'radio' : 'checkbox' ?>"
                 name="ballot_choice"
                 value="<?= $cid ?>"
                 data-name="<?= e($cand['full_name']) ?>"
                 data-pos="<?= e($cand['position_title']) ?>"
                 style="width:20px;height:20px;accent-color:var(--vc-indigo);cursor:pointer;">
        </div>
        <p style="margin:0;font-size:0.88rem;color:var(--vc-text);"><?= e($cand['short_bio'] ?: '') ?></p>
        <?php if (!empty($cand['manifesto'])): ?>
          <details onclick="event.stopPropagation();">
            <summary style="font-size:0.82rem;font-weight:600;color:var(--vc-indigo);cursor:pointer;">Read Manifesto</summary>
            <p style="font-size:0.83rem;color:var(--vc-muted);white-space:pre-line;margin:0.45rem 0 0;"><?= e($cand['manifesto']) ?></p>
          </details>
        <?php endif; ?>
      </label>
    <?php endforeach; ?>
  </div>

  <div class="card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
    <div id="selectionCounter" style="font-weight:600;color:var(--vc-navy);">0 of <?= $maxSel ?> selected</div>
    <button type="button" id="reviewBallotBtn" class="btn btn-primary btn-lg" disabled>
      Review Ballot <i data-lucide="arrow-right"></i>
    </button>
  </div>
</div>

<!-- Step 2: Review & Explicit Confirmation Screen -->
<div id="ballotReviewStep" class="card" style="display:none;max-width:680px;margin:0 auto;">
  <h2 style="margin-bottom:0.35rem;">Review Your Ballot</h2>
  <p style="color:var(--vc-muted);margin-bottom:1.25rem;">Please verify your selection(s) carefully. Once submitted, your vote cannot be changed.</p>

  <div id="reviewSummaryList" style="display:grid;gap:0.75rem;margin-bottom:1.25rem;"></div>

  <label style="display:flex;align-items:flex-start;gap:0.6rem;padding:0.9rem;background:var(--vc-bg);border:1px solid var(--vc-border);border-radius:10px;margin-bottom:1.25rem;cursor:pointer;">
    <input type="checkbox" id="explicitConfirmCheck" style="margin-top:0.2rem;width:18px;height:18px;">
    <span style="font-size:0.9rem;">I confirm this is my final ballot selection for <strong><?= e($election['title']) ?></strong>.</span>
  </label>

  <div style="display:flex;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;">
    <button type="button" id="backToBallotBtn" class="btn btn-outline">Back to Candidates</button>
    <button type="button" id="submitBallotBtn" class="btn btn-success btn-lg" disabled>
      <i data-lucide="lock"></i> Submit Secure Ballot
    </button>
  </div>
</div>

<script>
document.addEventListener('DOMContentLoaded', () => {
  const maxSel = <?= $maxSel ?>;
  const electionId = <?= $electionId ?>;
  const inputs = Array.from(document.querySelectorAll('input[name="ballot_choice"]'));
  const reviewBtn = document.getElementById('reviewBallotBtn');
  const counterEl = document.getElementById('selectionCounter');
  const selectStep = document.getElementById('ballotSelectStep');
  const reviewStep = document.getElementById('ballotReviewStep');
  const confirmCheck = document.getElementById('explicitConfirmCheck');
  const submitBtn = document.getElementById('submitBallotBtn');

  function syncUI() {
    const chosen = inputs.filter(i => i.checked);
    document.querySelectorAll('.candidate-card').forEach(card => {
      const inp = card.querySelector('input[name="ballot_choice"]');
      card.classList.toggle('selected', Boolean(inp && inp.checked));
    });
    counterEl.textContent = `${chosen.length} of ${maxSel} selected`;
    reviewBtn.disabled = chosen.length === 0 || chosen.length > maxSel;
  }

  inputs.forEach(inp => {
    inp.addEventListener('change', () => {
      if (maxSel > 1) {
        const chosen = inputs.filter(i => i.checked);
        if (chosen.length > maxSel) {
          inp.checked = false;
          VoteChain.showToast(`You may select at most ${maxSel} candidates.`, 'warning');
        }
      }
      syncUI();
    });
  });

  reviewBtn.addEventListener('click', () => {
    const chosen = inputs.filter(i => i.checked);
    document.getElementById('reviewSummaryList').innerHTML = chosen.map(c =>
      `<div style="padding:0.85rem 1rem;border:1px solid var(--vc-indigo);background:var(--vc-indigo-soft);border-radius:10px;display:flex;justify-content:space-between;align-items:center;">
         <div><strong>${c.dataset.name}</strong><div style="font-size:0.82rem;color:var(--vc-muted);">${c.dataset.pos}</div></div>
         <span class="badge badge-success">Selected</span>
       </div>`
    ).join('');
    selectStep.style.display = 'none';
    reviewStep.style.display = 'block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.getElementById('backToBallotBtn').addEventListener('click', () => {
    confirmCheck.checked = false;
    submitBtn.disabled = true;
    reviewStep.style.display = 'none';
    selectStep.style.display = 'block';
  });

  confirmCheck.addEventListener('change', () => {
    submitBtn.disabled = !confirmCheck.checked;
  });

  submitBtn.addEventListener('click', async () => {
    const chosenIds = inputs.filter(i => i.checked).map(i => Number(i.value));
    submitBtn.disabled = true;
    submitBtn.textContent = 'Recording Ballot...';
    try {
      const res = await VoteChain.apiFetch('<?= e(url('api/voting.php')) ?>', {
        method: 'POST',
        body: JSON.stringify({
          election_id: electionId,
          candidate_ids: chosenIds,
          confirmed: true
        })
      });
      VoteChain.showToast(res.message, 'success');
      window.location.href = res.data.redirect_url;
    } catch (err) {
      VoteChain.showToast(err.message, 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Secure Ballot';
    }
  });
});
</script>
<?php include dirname(__DIR__) . '/includes/footer.php'; ?>
