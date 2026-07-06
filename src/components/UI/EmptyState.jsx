export const EmptyState = ({ icon, title, description, action, actionLabel }) => (
  <div style={{
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', padding: '80px 32px', textAlign: 'center',
  }}>
    <div style={{ marginBottom: '20px', opacity: 0.4 }}>
      {icon || <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>}
    </div>
    <h3 style={{ marginBottom: '8px', fontSize: '1.1rem' }}>{title}</h3>
    <p style={{ color: 'var(--text-tertiary)', maxWidth: '320px', marginBottom: '24px', fontSize: '0.875rem', lineHeight: 1.6 }}>
      {description}
    </p>
    {action && (
      <button className="btn btn-primary" onClick={action}>{actionLabel || 'Get Started'}</button>
    )}
  </div>
);
