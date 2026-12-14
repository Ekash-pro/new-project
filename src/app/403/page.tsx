import Link from 'next/link';

export default function ForbiddenPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
      <div className="card" style={{ maxWidth: 480, textAlign: 'center', padding: '2.5rem' }}>
        <div className="badge badge-danger" style={{ marginBottom: '1rem' }}>Error 403</div>
        <h1>Access Restricted</h1>
        <p style={{ color: 'var(--vc-muted)', marginBottom: '1.5rem' }}>
          You do not have the required role permissions to view this resource.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link href="/" className="btn btn-outline">Return Home</Link>
          <Link href="/login" className="btn btn-primary">Sign In</Link>
        </div>
      </div>
    </div>
  );
}
