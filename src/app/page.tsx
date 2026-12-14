import React from 'react';
import Link from 'next/link';
import { RowDataPacket } from 'mysql2/promise';
import {
  Activity,
  ArrowRight,
  Award,
  BarChart2,
  CheckCircle2,
  FileCheck,
  Lock,
  PieChart,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Vote,
} from 'lucide-react';
import { dbQuery } from '@/lib/db';
import { getCurrentUser, getSetting, roleHomeUrl } from '@/lib/auth';
import { syncElectionStatuses } from '@/lib/lifecycle';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  await syncElectionStatuses();
  const user = await getCurrentUser();
  const supportEmail = await getSetting('support_email', 'elections@votechain.edu');
  const institutionName = await getSetting('institution_name', 'VoteChain');

  const stats = { voters: 0, elections: 0, ballots: 0, active: 0 };
  try {
    const [v] = await dbQuery<RowDataPacket[]>("SELECT COUNT(*) AS c FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.slug = 'voter' AND u.account_status = 'active'");
    const [e] = await dbQuery<RowDataPacket[]>("SELECT COUNT(*) AS c FROM elections WHERE status <> 'archived'");
    const [b] = await dbQuery<RowDataPacket[]>('SELECT COUNT(*) AS c FROM ballots WHERE is_valid = 1');
    const [a] = await dbQuery<RowDataPacket[]>("SELECT COUNT(*) AS c FROM elections WHERE status = 'active'");
    stats.voters = Number(v?.c || 0);
    stats.elections = Number(e?.c || 0);
    stats.ballots = Number(b?.c || 0);
    stats.active = Number(a?.c || 0);
  } catch {
    // Graceful fallback
  }

  return (
    <>
      <header className="landing-nav">
        <div className="container landing-nav-inner">
          <Link href="/" className="brand">
            <img src="/images/logo.svg" alt="VoteChain Logo" />
            <span>VoteChain</span>
          </Link>

          <nav className="nav-links" aria-label="Primary">
            <a href="#home">Home</a>
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#security">Security</a>
            <a href="#faq">FAQ</a>
            <a href="#contact">Contact</a>
          </nav>

          <div className="nav-actions">
            {user ? (
              <Link href={roleHomeUrl(user.role_slug)} className="btn btn-primary">Go to Dashboard</Link>
            ) : (
              <>
                <Link href="/login" className="btn btn-outline">Login</Link>
                <Link href="/register" className="btn btn-primary">Get Started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main">
        <section className="hero-section" id="home">
          <div className="container hero-grid">
            <div>
              <div className="hero-pill">
                <span className="live-dot" />
                <span>{stats.active} Active Institutional Election{stats.active === 1 ? '' : 's'} Running Now</span>
              </div>
              <h1 className="hero-title">
                Your Vote. Your Voice. <span>Your Future.</span>
              </h1>
              <p className="hero-desc">
                VoteChain empowers universities, governance boards, and institutions to conduct secure,
                privacy-preserving online elections with real-time turnout monitoring, automated verification,
                and auditable result publication.
              </p>
              <div className="hero-ctas">
                <Link href={user ? roleHomeUrl(user.role_slug) : '/register'} className="btn btn-primary btn-lg">
                  <span>Get Started</span>
                  <ArrowRight size={18} />
                </Link>
                <a href="#features" className="btn btn-outline btn-lg">Explore Features</a>
              </div>
              <div className="hero-trust">
                <span><ShieldCheck size={16} color="var(--vc-success)" /> Privacy-Preserving Ballots</span>
                <span><Lock size={16} color="var(--vc-indigo)" /> Role-Based Access Control</span>
                <span><FileCheck size={16} color="var(--vc-blue)" /> Full Audit Trails</span>
              </div>
            </div>

            <div className="hero-visual">
              <div className="hero-mockup">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', paddingBottom: '0.85rem', borderBottom: '1px solid var(--vc-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <img src="/images/logo.svg" alt="" style={{ width: 28, height: 28 }} />
                    <div>
                      <strong style={{ display: 'block', fontSize: '0.9rem', color: 'var(--vc-navy)' }}>Institutional Ballot Console</strong>
                      <span style={{ fontSize: '0.75rem', color: 'var(--vc-muted)' }}>React + Next.js + MySQL Transactions</span>
                    </div>
                  </div>
                  <span className="badge badge-success">Verified</span>
                </div>

                <div style={{ display: 'grid', gap: '0.75rem' }}>
                  <div style={{ padding: '0.9rem', borderRadius: 12, border: '1px solid var(--vc-indigo)', background: 'var(--vc-indigo-soft)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--vc-navy)', fontSize: '0.92rem' }}>Student Council Presidential Ballot</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--vc-muted)' }}>Single-choice verified institutional ballot</div>
                    </div>
                    <span className="badge badge-info">Active</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <div style={{ padding: '0.85rem', borderRadius: 12, background: 'var(--vc-bg)', border: '1px solid var(--vc-border)' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--vc-muted)' }}>Registered Voters</div>
                      <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--vc-navy)' }}>{stats.voters.toLocaleString()}</div>
                    </div>
                    <div style={{ padding: '0.85rem', borderRadius: 12, background: 'var(--vc-bg)', border: '1px solid var(--vc-border)' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--vc-muted)' }}>Verified Ballots Cast</div>
                      <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--vc-indigo)' }}>{stats.ballots.toLocaleString()}</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="floating-stat top-left">
                <div className="icon-box" style={{ margin: 0, width: 38, height: 38, background: 'var(--vc-success-soft)', color: 'var(--vc-success)' }}>
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vc-muted)', fontWeight: 600 }}>Duplicate Prevention</div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--vc-navy)' }}>1 Voter = 1 Ballot</div>
                </div>
              </div>

              <div className="floating-stat bottom-right">
                <div className="icon-box" style={{ margin: 0, width: 38, height: 38 }}>
                  <BarChart2 size={20} />
                </div>
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vc-muted)', fontWeight: 600 }}>Managed Elections</div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--vc-navy)' }}>{stats.elections.toLocaleString()} Configured</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section section-white" id="features">
          <div className="container">
            <div className="section-header">
              <div className="section-kicker">Platform Capabilities</div>
              <h2 className="section-title">Everything Required for Institutional Governance</h2>
              <p style={{ color: 'var(--vc-muted)' }}>Purpose-built React portals for administrators, election officers, candidates, and verified voters.</p>
            </div>

            <div className="features-grid">
              <article className="feature-card">
                <div className="icon-box"><UserCheck size={20} /></div>
                <h3>Secure Voter Authentication</h3>
                <p style={{ color: 'var(--vc-muted)', fontSize: '0.92rem' }}>Bcrypt password hashing, brute-force throttling, HttpOnly JWT sessions, and role-enforced portals.</p>
              </article>
              <article className="feature-card">
                <div className="icon-box"><Vote size={20} /></div>
                <h3>Seamless Online Voting</h3>
                <p style={{ color: 'var(--vc-muted)', fontSize: '0.92rem' }}>Guided multi-step ballot experience with candidate manifestos, explicit ballot review, and instant participation receipts.</p>
              </article>
              <article className="feature-card">
                <div className="icon-box"><Activity size={20} /></div>
                <h3>Real-Time Election Monitoring</h3>
                <p style={{ color: 'var(--vc-muted)', fontSize: '0.92rem' }}>Live turnout polling, countdown timers, and automated low-turnout warnings without leaking premature tallies.</p>
              </article>
              <article className="feature-card">
                <div className="icon-box"><Award size={20} /></div>
                <h3>Automated Results</h3>
                <p style={{ color: 'var(--vc-muted)', fontSize: '0.92rem' }}>Policy-gated result publication, locked official snapshots, Chart.js visualizations, and printable reports.</p>
              </article>
              <article className="feature-card">
                <div className="icon-box"><PieChart size={20} /></div>
                <h3>Advanced Analytics</h3>
                <p style={{ color: 'var(--vc-muted)', fontSize: '0.92rem' }}>Filterable participation trends across departments, classes, and date ranges with one-click CSV report exports.</p>
              </article>
              <article className="feature-card">
                <div className="icon-box"><ShieldAlert size={20} /></div>
                <h3>Complete Audit Trails</h3>
                <p style={{ color: 'var(--vc-muted)', fontSize: '0.92rem' }}>Append-only administrative event history tracking authentication, approvals, election changes, and result releases.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="section" id="how-it-works">
          <div className="container">
            <div className="section-header">
              <div className="section-kicker">Workflow</div>
              <h2 className="section-title">How VoteChain Works</h2>
              <p style={{ color: 'var(--vc-muted)' }}>From verified eligibility to anonymized tallying in three clear steps.</p>
            </div>
            <div className="steps-grid">
              <div className="step-card">
                <div className="step-num">1</div>
                <h3>Register &amp; Authenticate</h3>
                <p style={{ color: 'var(--vc-muted)', fontSize: '0.92rem' }}>Voters sign in with verified institutional credentials or enroll via administrator-approved registration and CSV rosters.</p>
              </div>
              <div className="step-card">
                <div className="step-num">2</div>
                <h3>Cast Your Vote</h3>
                <p style={{ color: 'var(--vc-muted)', fontSize: '0.92rem' }}>Inspect approved candidate profiles, review selections, and submit inside an atomic MySQL transaction separating identity from choices.</p>
              </div>
              <div className="step-card">
                <div className="step-num">3</div>
                <h3>View Published Results</h3>
                <p style={{ color: 'var(--vc-muted)', fontSize: '0.92rem' }}>Once the election closes and publication policy authorizes release, inspect verified counts, charts, and downloadable summaries.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="section section-white" id="security">
          <div className="container">
            <div className="grid-2" style={{ alignItems: 'center', gap: '2rem' }}>
              <div>
                <div className="section-kicker">Architecture &amp; Privacy</div>
                <h2 className="section-title">Ballot Secrecy by Database Design</h2>
                <p style={{ color: 'var(--vc-muted)', marginBottom: '1.25rem' }}>
                  VoteChain enforces strict structural separation between <code>voter_participation</code> (who voted)
                  and <code>ballots</code> / <code>ballot_selections</code> (what was selected). Neither administrators
                  nor audit logs can map a voter to their candidate choice.
                </p>
              </div>
              <div className="card" style={{ background: 'var(--vc-navy)', color: '#fff', padding: '2rem' }}>
                <h3 style={{ color: '#fff', marginBottom: '1rem' }}>Institutional Governance Guarantee</h3>
                <div style={{ display: 'grid', gap: '0.9rem', fontSize: '0.9rem', color: '#CBD5E1' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.6rem' }}>
                    <span>Frontend Stack</span><strong style={{ color: '#fff' }}>Next.js 15 + React 19</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.6rem' }}>
                    <span>Ballot Transaction Mode</span><strong style={{ color: '#fff' }}>Atomic MySQL + Row Lock</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.6rem' }}>
                    <span>Voter-to-Choice Link</span><strong style={{ color: '#4ADE80' }}>None Stored</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Role Enforcement</span><strong style={{ color: '#fff' }}>4-Tier Server RBAC</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="faq">
          <div className="container">
            <div className="section-header">
              <div className="section-kicker">Questions</div>
              <h2 className="section-title">Frequently Asked Questions</h2>
            </div>
            <div className="faq-list">
              <details className="faq-item" open>
                <summary>Can administrators see who I voted for?</summary>
                <p>No. VoteChain stores your participation receipt separately from anonymized ballot rows. There is no foreign key connecting your user account to any candidate selection.</p>
              </details>
              <details className="faq-item">
                <summary>What prevents someone from voting twice?</summary>
                <p>A database-level unique constraint on <code>(election_id, user_id)</code> combined with transactional row locking prevents duplicate submissions even under concurrent requests.</p>
              </details>
              <details className="faq-item">
                <summary>When are election results visible?</summary>
                <p>Results remain sealed during active voting unless an election&apos;s official publication policy authorizes release after closing, on a scheduled release timestamp, or upon administrator publication.</p>
              </details>
            </div>
          </div>
        </section>

        <section className="section section-white" id="contact">
          <div className="container" style={{ textAlign: 'center', maxWidth: 740 }}>
            <div className="section-kicker">Role Portals &amp; Demo Access</div>
            <h2 className="section-title">Choose Your Sign-In Portal</h2>
            <p style={{ color: 'var(--vc-muted)', marginBottom: '1.75rem' }}>
              Select your dedicated portal below or contact{' '}
              <a href={`mailto:${supportEmail}`}>{supportEmail}</a> for institutional support.
            </p>
            <div style={{ display: 'flex', gap: '0.85rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link href="/voter/login" className="btn btn-primary btn-lg">User / Voter Login</Link>
              <Link href="/candidate/login" className="btn btn-outline btn-lg">Candidate Login</Link>
              <Link href="/admin/login" className="btn btn-navy btn-lg">Admin Login</Link>
              <Link href="/officer/login" className="btn btn-outline btn-lg">Officer Login</Link>
              <Link href="/help" className="btn btn-ghost btn-lg">Help &amp; Docs</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', paddingBottom: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
            <div className="brand" style={{ color: '#fff' }}>
              <img src="/images/logo.svg" alt="VoteChain" />
              <span>VoteChain</span>
            </div>
            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', fontSize: '0.88rem' }}>
              <Link href="/voter/login">Voter Login</Link>
              <Link href="/candidate/login">Candidate Login</Link>
              <Link href="/admin/login">Admin Login</Link>
              <Link href="/login">All Portals</Link>
              <Link href="/help">Help &amp; Support</Link>
            </div>
          </div>
          <p style={{ margin: '1.25rem 0 0', fontSize: '0.82rem', color: '#94A3B8' }}>
            &copy; {new Date().getFullYear()} {institutionName}. Institutional Online Voting Platform.
          </p>
        </div>
      </footer>
    </>
  );
}
