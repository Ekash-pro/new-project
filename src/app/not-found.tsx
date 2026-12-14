import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
      <div className="card" style={{ maxWidth: 480, textAlign: 'center', padding: '2.5rem' }}>
        <div className="badge badge-warning" style={{ marginBottom: '1rem' }}>Error 404</div>
        <h1>Page Not Found</h1>
        <p style={{ color: 'var(--vc-muted)', marginBottom: '1.5rem' }}>
          The VoteChain page or election resource you requested could not be located.
        </p>
        <Link href="/" className="btn btn-primary">Back to VoteChain</Link>
      </div>
    </div>
  );
}
