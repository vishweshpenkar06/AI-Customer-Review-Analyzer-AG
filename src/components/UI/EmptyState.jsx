export const EmptyState = ({ icon, title, description, action, actionLabel }) => (
  <div style={{
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', padding: '64px 32px', textAlign: 'center',
  }}>
    <div style={{
      fontSize: '4rem', marginBottom: '16px',
      animation: 'float 3s ease-in-out infinite',
    }}>
      {icon || '🔍'}
    </div>
    <h3 style={{ marginBottom: '8px', fontSize: '1.1rem' }}>{title}</h3>
    <p style={{ color: 'var(--text-muted)', maxWidth: '320px', marginBottom: '24px', fontSize: '0.9rem' }}>
      {description}
    </p>
    {action && (
      <button className="btn btn-primary" onClick={action}>{actionLabel || 'Get Started'}</button>
    )}
  </div>
);
