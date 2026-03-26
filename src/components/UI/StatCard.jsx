export const StatCard = ({ icon, label, value, trend, trendLabel, accent }) => {
  const isPositive = trend > 0;
  return (
    <div className="card" style={{ padding: '20px', position: 'relative', overflow: 'hidden' }}>
      {accent && (
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, height: '3px',
          background: 'var(--gradient-accent)',
        }}/>
      )}
      <div className="flex items-center justify-between mb-12">
        <span style={{
          fontSize: '1.4rem',
          background: 'var(--gradient-accent)',
          borderRadius: '10px',
          width: '44px', height: '44px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {icon}
        </span>
        {trend !== undefined && trend !== null && (
          <span style={{
            fontSize: '0.75rem', fontWeight: 600,
            color: isPositive ? 'var(--success)' : 'var(--danger)',
            background: isPositive ? 'var(--success-bg)' : 'var(--danger-bg)',
            padding: '3px 8px', borderRadius: '99px',
          }}>
            {isPositive ? '↑' : '↓'} {Math.abs(trend)}%
          </span>
        )}
      </div>
      <div style={{ fontSize: '1.8rem', fontWeight: 800, lineHeight: 1, color: 'var(--text-primary)' }}>
        {value ?? '—'}
      </div>
      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>{label}</div>
      {trendLabel && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>{trendLabel}</div>}
    </div>
  );
};
