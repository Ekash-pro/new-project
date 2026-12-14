<?php
require_once __DIR__ . '/includes/bootstrap.php';

$user = current_user($pdo);

// Live aggregate statistics from MySQL (non-sensitive summary counts only)
$stats = [
    'voters' => 0,
    'elections' => 0,
    'ballots' => 0,
    'active' => 0,
];
try {
    $stats['voters'] = (int)$pdo->query("SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.slug = 'voter' AND u.account_status = 'active'")->fetchColumn();
    $stats['elections'] = (int)$pdo->query("SELECT COUNT(*) FROM elections WHERE status <> 'archived'")->fetchColumn();
    $stats['ballots'] = (int)$pdo->query("SELECT COUNT(*) FROM ballots WHERE is_valid = 1")->fetchColumn();
    $stats['active'] = (int)$pdo->query("SELECT COUNT(*) FROM elections WHERE status = 'active'")->fetchColumn();
} catch (Throwable $e) {
    // Graceful fallback if DB is being initialized
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>VoteChain — Institutional Online Voting Management Platform</title>
  <link rel="icon" type="image/svg+xml" href="<?= e(url('assets/images/favicon.svg')) ?>">
  <link rel="stylesheet" href="<?= e(url('assets/css/style.css')) ?>">
  <script src="https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js" defer></script>
</head>
<body>
<a class="skip-link" href="#main">Skip to main content</a>

<header class="landing-nav">
  <div class="container landing-nav-inner">
    <a href="<?= e(url('index.php')) ?>" class="brand">
      <img src="<?= e(url('assets/images/logo.svg')) ?>" alt="VoteChain Logo">
      <span>VoteChain</span>
    </a>

    <nav class="nav-links" id="landingNavLinks" aria-label="Primary">
      <a href="#home">Home</a>
      <a href="#features">Features</a>
      <a href="#how-it-works">How It Works</a>
      <a href="#security">Security</a>
      <a href="#faq">FAQ</a>
      <a href="#contact">Contact</a>
    </nav>

    <div class="nav-actions">
      <?php if ($user): ?>
        <a href="<?= e(role_home_url($user['role_slug'])) ?>" class="btn btn-primary">Go to Dashboard</a>
      <?php else: ?>
        <a href="<?= e(url('login.php')) ?>" class="btn btn-outline">Login</a>
        <a href="<?= e(url('register.php')) ?>" class="btn btn-primary">Get Started</a>
      <?php endif; ?>
      <button type="button" class="mobile-nav-toggle" id="landingNavToggle" aria-label="Open menu">
        <i data-lucide="menu"></i>
      </button>
    </div>
  </div>
</header>

<main id="main">
  <!-- Hero Section -->
  <section class="hero-section" id="home">
    <div class="container hero-grid">
      <div>
        <div class="hero-pill">
          <span class="live-dot"></span>
          <span><?= $stats['active'] ?> Active Institutional Election<?= $stats['active'] === 1 ? '' : 's' ?> Running Now</span>
        </div>
        <h1 class="hero-title">Your Vote. Your Voice. <span>Your Future.</span></h1>
        <p class="hero-desc">
          VoteChain empowers universities, governance boards, and institutions to conduct secure,
          privacy-preserving online elections with real-time turnout monitoring, automated verification,
          and auditable result publication.
        </p>
        <div class="hero-ctas">
          <a href="<?= e($user ? role_home_url($user['role_slug']) : url('register.php')) ?>" class="btn btn-primary btn-lg">
            <span>Get Started</span>
            <i data-lucide="arrow-right"></i>
          </a>
          <a href="#features" class="btn btn-outline btn-lg">Explore Features</a>
        </div>
        <div class="hero-trust">
          <span><i data-lucide="shield-check" style="width:16px;height:16px;color:var(--vc-success);"></i> Privacy-Preserving Ballots</span>
          <span><i data-lucide="lock" style="width:16px;height:16px;color:var(--vc-indigo);"></i> Role-Based Access Control</span>
          <span><i data-lucide="file-check" style="width:16px;height:16px;color:var(--vc-blue);"></i> Full Audit Trails</span>
        </div>
      </div>

      <div class="hero-visual">
        <div class="hero-mockup">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1rem;padding-bottom:0.85rem;border-bottom:1px solid var(--vc-border);">
            <div style="display:flex;align-items:center;gap:0.6rem;">
              <img src="<?= e(url('assets/images/logo.svg')) ?>" alt="" style="width:28px;height:28px;">
              <div>
                <strong style="display:block;font-size:0.9rem;color:var(--vc-navy);">Institutional Ballot Console</strong>
                <span style="font-size:0.75rem;color:var(--vc-muted);">Atomic Transactional Submission</span>
              </div>
            </div>
            <span class="badge badge-success">Verified</span>
          </div>

          <div style="display:grid;gap:0.75rem;">
            <div style="padding:0.9rem;border-radius:12px;border:1px solid var(--vc-indigo);background:var(--vc-indigo-soft);display:flex;justify-content:space-between;align-items:center;">
              <div>
                <div style="font-weight:700;color:var(--vc-navy);font-size:0.92rem;">Student Council Presidential Ballot</div>
                <div style="font-size:0.78rem;color:var(--vc-muted);">Single-choice verified institutional ballot</div>
              </div>
              <span class="badge badge-info">Active</span>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
              <div style="padding:0.85rem;border-radius:12px;background:var(--vc-bg);border:1px solid var(--vc-border);">
                <div style="font-size:0.75rem;color:var(--vc-muted);">Registered Voters</div>
                <div style="font-size:1.35rem;font-weight:800;color:var(--vc-navy);"><?= number_format($stats['voters']) ?></div>
              </div>
              <div style="padding:0.85rem;border-radius:12px;background:var(--vc-bg);border:1px solid var(--vc-border);">
                <div style="font-size:0.75rem;color:var(--vc-muted);">Verified Ballots Cast</div>
                <div style="font-size:1.35rem;font-weight:800;color:var(--vc-indigo);"><?= number_format($stats['ballots']) ?></div>
              </div>
            </div>

            <div style="padding:0.85rem;border-radius:12px;background:var(--vc-bg);border:1px solid var(--vc-border);">
              <div style="display:flex;justify-content:space-between;font-size:0.78rem;margin-bottom:0.4rem;">
                <span style="font-weight:600;color:var(--vc-navy);">Anonymity Isolation</span>
                <span style="color:var(--vc-success);font-weight:600;">Zero Identity Linkage</span>
              </div>
              <div style="height:7px;border-radius:999px;background:#E2E8F0;overflow:hidden;">
                <div style="width:100%;height:100%;background:linear-gradient(90deg,var(--vc-indigo),var(--vc-blue));"></div>
              </div>
            </div>
          </div>
        </div>

        <div class="floating-stat top-left">
          <div class="icon-box" style="margin:0;width:38px;height:38px;background:var(--vc-success-soft);color:var(--vc-success);">
            <i data-lucide="check-circle-2"></i>
          </div>
          <div>
            <div style="font-size:0.72rem;color:var(--vc-muted);font-weight:600;">Duplicate Prevention</div>
            <div style="font-size:0.9rem;font-weight:800;color:var(--vc-navy);">1 Voter = 1 Ballot</div>
          </div>
        </div>

        <div class="floating-stat bottom-right">
          <div class="icon-box" style="margin:0;width:38px;height:38px;">
            <i data-lucide="bar-chart-2"></i>
          </div>
          <div>
            <div style="font-size:0.72rem;color:var(--vc-muted);font-weight:600;">Managed Elections</div>
            <div style="font-size:0.9rem;font-weight:800;color:var(--vc-navy);"><?= number_format($stats['elections']) ?> Configured</div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Features Section -->
  <section class="section section-white" id="features">
    <div class="container">
      <div class="section-header">
        <div class="section-kicker">Platform Capabilities</div>
        <h2 class="section-title">Everything Required for Institutional Governance</h2>
        <p style="color:var(--vc-muted);">Purpose-built modules for administrators, election officers, candidates, and verified voters.</p>
      </div>

      <div class="features-grid">
        <article class="feature-card">
          <div class="icon-box"><i data-lucide="user-check"></i></div>
          <h3>Secure Voter Authentication</h3>
          <p style="color:var(--vc-muted);font-size:0.92rem;">Bcrypt password hashing, brute-force throttling, CSRF verification, session regeneration, and optional WebAuthn passkey support.</p>
        </article>

        <article class="feature-card">
          <div class="icon-box"><i data-lucide="vote"></i></div>
          <h3>Seamless Online Voting</h3>
          <p style="color:var(--vc-muted);font-size:0.92rem;">Guided multi-step ballot experience with candidate manifestos, explicit ballot review, and instant participation receipts.</p>
        </article>

        <article class="feature-card">
          <div class="icon-box"><i data-lucide="activity"></i></div>
          <h3>Real-Time Election Monitoring</h3>
          <p style="color:var(--vc-muted);font-size:0.92rem;">Live turnout polling, countdown timers, and automated low-turnout warnings without leaking premature candidate tallies.</p>
        </article>

        <article class="feature-card">
          <div class="icon-box"><i data-lucide="award"></i></div>
          <h3>Automated Results</h3>
          <p style="color:var(--vc-muted);font-size:0.92rem;">Policy-gated result publication, locked official snapshots, Chart.js visualizations, winner callouts, and printable reports.</p>
        </article>

        <article class="feature-card">
          <div class="icon-box"><i data-lucide="pie-chart"></i></div>
          <h3>Advanced Analytics</h3>
          <p style="color:var(--vc-muted);font-size:0.92rem;">Filterable participation trends across departments, classes, and date ranges with one-click CSV report exports.</p>
        </article>

        <article class="feature-card">
          <div class="icon-box"><i data-lucide="shield-alert"></i></div>
          <h3>Complete Audit Trails</h3>
          <p style="color:var(--vc-muted);font-size:0.92rem;">Append-only administrative event history tracking authentication, approvals, election changes, and result releases.</p>
        </article>
      </div>
    </div>
  </section>

  <!-- How It Works -->
  <section class="section" id="how-it-works">
    <div class="container">
      <div class="section-header">
        <div class="section-kicker">Workflow</div>
        <h2 class="section-title">How VoteChain Works</h2>
        <p style="color:var(--vc-muted);">From verified eligibility to anonymized tallying in three clear steps.</p>
      </div>

      <div class="steps-grid">
        <div class="step-card">
          <div class="step-num">1</div>
          <h3>Register &amp; Authenticate</h3>
          <p style="color:var(--vc-muted);font-size:0.92rem;">Voters sign in with verified institutional credentials or enroll via administrator-approved registration and CSV rosters.</p>
        </div>

        <div class="step-card">
          <div class="step-num">2</div>
          <h3>Cast Your Vote</h3>
          <p style="color:var(--vc-muted);font-size:0.92rem;">Inspect approved candidate profiles, review selections, and submit inside an atomic transaction separating identity from ballot choices.</p>
        </div>

        <div class="step-card">
          <div class="step-num">3</div>
          <h3>View Published Results</h3>
          <p style="color:var(--vc-muted);font-size:0.92rem;">Once the election closes and publication policy authorizes release, inspect verified counts, charts, and downloadable summaries.</p>
        </div>
      </div>
    </div>
  </section>

  <!-- Security & Trust -->
  <section class="section section-white" id="security">
    <div class="container">
      <div class="grid-2" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:2rem;align-items:center;">
        <div>
          <div class="section-kicker">Architecture &amp; Privacy</div>
          <h2 class="section-title">Ballot Secrecy by Database Design</h2>
          <p style="color:var(--vc-muted);margin-bottom:1.25rem;">
            VoteChain enforces strict structural separation between <code>voter_participation</code> (who voted)
            and <code>ballots</code> / <code>ballot_selections</code> (what was selected). Neither administrators
            nor audit logs can map a voter to their candidate choice.
          </p>
          <ul style="padding-left:1.1rem;color:var(--vc-text);display:grid;gap:0.55rem;">
            <li><strong>Unique Participation Constraint:</strong> Guarantees one ballot per voter per election even under concurrent submissions.</li>
            <li><strong>Server-Side Time &amp; Eligibility Gates:</strong> Rejects early, late, paused, or unauthorized ballot requests.</li>
            <li><strong>Prepared SQL Statements &amp; CSRF Tokens:</strong> Protects every state-changing endpoint against injection and forgery.</li>
          </ul>
        </div>
        <div class="card" style="background:var(--vc-navy);color:#fff;padding:2rem;">
          <h3 style="color:#fff;margin-bottom:1rem;">Institutional Governance Guarantee</h3>
          <div style="display:grid;gap:0.9rem;font-size:0.9rem;color:#CBD5E1;">
            <div style="display:flex;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:0.6rem;">
              <span>Password Security</span><strong style="color:#fff;">Bcrypt / password_hash()</strong>
            </div>
            <div style="display:flex;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:0.6rem;">
              <span>Ballot Transaction Mode</span><strong style="color:#fff;">Atomic InnoDB + Row Lock</strong>
            </div>
            <div style="display:flex;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:0.6rem;">
              <span>Voter-to-Choice Link</span><strong style="color:#4ADE80;">None Stored</strong>
            </div>
            <div style="display:flex;justify-content:space-between;">
              <span>Role Enforcement</span><strong style="color:#fff;">4-Tier Server RBAC</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- FAQ -->
  <section class="section" id="faq">
    <div class="container">
      <div class="section-header">
        <div class="section-kicker">Questions</div>
        <h2 class="section-title">Frequently Asked Questions</h2>
      </div>
      <div class="faq-list">
        <details class="faq-item" open>
          <summary>Can administrators see who I voted for?</summary>
          <p>No. VoteChain stores your participation receipt separately from anonymized ballot rows. There is no foreign key or link connecting your user account to any candidate selection.</p>
        </details>
        <details class="faq-item">
          <summary>What prevents someone from voting twice?</summary>
          <p>A database-level unique constraint on <code>(election_id, user_id)</code> combined with transactional row locking prevents duplicate submissions even if two requests arrive simultaneously.</p>
        </details>
        <details class="faq-item">
          <summary>When are election results visible?</summary>
          <p>Results remain sealed during active voting unless an election's official publication policy authorizes release after closing, on a scheduled release timestamp, or upon administrator publication.</p>
        </details>
        <details class="faq-item">
          <summary>Can our institution import existing voter rosters?</summary>
          <p>Yes. Administrators can upload CSV voter lists with duplicate detection, validation summaries, and a downloadable CSV template.</p>
        </details>
      </div>
    </div>
  </section>

  <!-- Contact / CTA -->
  <section class="section section-white" id="contact">
    <div class="container" style="text-align:center;max-width:680px;">
      <div class="section-kicker">Get Started</div>
      <h2 class="section-title">Ready to Conduct a Trusted Institutional Election?</h2>
      <p style="color:var(--vc-muted);margin-bottom:1.75rem;">
        Sign in to your VoteChain workspace or register as an eligible voter. Need institutional onboarding? Contact
        <a href="mailto:<?= e(get_setting($pdo, 'support_email', 'elections@votechain.edu')) ?>"><?= e(get_setting($pdo, 'support_email', 'elections@votechain.edu')) ?></a>.
      </p>
      <div style="display:flex;gap:0.9rem;justify-content:center;flex-wrap:wrap;">
        <a href="<?= e(url('voter/login.php')) ?>" class="btn btn-primary btn-lg">User / Voter Login</a>
        <a href="<?= e(url('candidate/login.php')) ?>" class="btn btn-outline btn-lg">Candidate Login</a>
        <a href="<?= e(url('admin/login.php')) ?>" class="btn btn-navy btn-lg">Admin Login</a>
        <a href="<?= e(url('officer/login.php')) ?>" class="btn btn-outline btn-lg">Officer Login</a>
        <a href="<?= e(url('help.php')) ?>" class="btn btn-ghost btn-lg">Help &amp; Docs</a>
      </div>
    </div>
  </section>
</main>

<footer class="landing-footer">
  <div class="container">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;padding-bottom:1.5rem;border-bottom:1px solid rgba(255,255,255,0.1);">
      <div class="brand" style="color:#fff;">
        <img src="<?= e(url('assets/images/logo.svg')) ?>" alt="VoteChain">
        <span>VoteChain</span>
      </div>
      <div style="display:flex;gap:1.5rem;flex-wrap:wrap;font-size:0.88rem;">
        <a href="#features">Features</a>
        <a href="#how-it-works">How It Works</a>
        <a href="#security">Security</a>
        <a href="<?= e(url('help.php')) ?>">Help &amp; Support</a>
        <a href="<?= e(url('voter/login.php')) ?>">Voter Login</a>
        <a href="<?= e(url('candidate/login.php')) ?>">Candidate Login</a>
        <a href="<?= e(url('admin/login.php')) ?>">Admin Login</a>
        <a href="<?= e(url('login.php')) ?>">All Portals</a>
      </div>
    </div>
    <p style="margin:1.25rem 0 0;font-size:0.82rem;color:#94A3B8;">
      &copy; <?= date('Y') ?> <?= e(get_setting($pdo, 'institution_name', 'VoteChain')) ?>. Institutional Online Voting Platform.
    </p>
  </div>
</footer>

<script>
document.addEventListener('DOMContentLoaded', () => {
  if (window.lucide) window.lucide.createIcons();
  const toggle = document.getElementById('landingNavToggle');
  const nav = document.getElementById('landingNavLinks');
  toggle?.addEventListener('click', () => nav?.classList.toggle('mobile-open'));
});
</script>
</body>
</html>
