export function LoadingSpinner({ size = 'md', text = 'Loading...' }) {
  const sizes = { sm: '14px', md: '20px', lg: '32px' };
  const borderWidth = { sm: '2px', md: '2px', lg: '3px' };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '40px 20px',
      gap: '12px',
    }}>
      <div className="spinner" style={{
        width: sizes[size],
        height: sizes[size],
        borderWidth: borderWidth[size],
      }} />
      {text && <p style={{ color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>{text}</p>}
    </div>
  );
}

export function EmptyState({ icon = '📄', title, description, action }) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '60px 20px',
      textAlign: 'center',
    }}>
      <div style={{ fontSize: '48px', marginBottom: '16px' }}>{icon}</div>
      <h3 style={{ marginBottom: '8px', fontSize: '1.1rem' }}>{title}</h3>
      {description && (
        <p style={{ color: 'var(--text-tertiary)', marginBottom: '20px', maxWidth: '400px', fontSize: '0.9rem' }}>
          {description}
        </p>
      )}
      {action}
    </div>
  );
}

export function ErrorDisplay({ error, onRetry }) {
  return (
    <div style={{
      padding: '20px',
      background: '#FEE2E2',
      borderRadius: '10px',
      border: '1px solid #FECACA',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
        <span style={{ color: '#DC2626', fontWeight: 600 }}>Error</span>
      </div>
      <p style={{ color: '#991B1B', fontSize: '0.9rem', marginBottom: '12px' }}>
        {error?.message || 'Something went wrong'}
      </p>
      {onRetry && (
        <button className="btn btn-secondary btn-sm" onClick={onRetry}>
          Try Again
        </button>
      )}
    </div>
  );
}
