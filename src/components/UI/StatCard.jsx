export const StatCard = ({ icon, label, value, trend, trendLabel, accent }) => {
  const isPositive = trend > 0;
  return (
    <div className="card" style={{ padding: '18px', position: 'relative', overflow: 'hidden' }}>
      {accent && (
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, height: '2px',
          background: 'var(--teal)',
        }}/>
      )}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
        <span style={{
          fontSize: '1.1rem',
          color: 'var(--teal)',
          opacity: 0.7,
        }}>
          {icon}
        </span>
        {trend !== undefined && trend !== null && (
          <span style={{
            fontSize: '0.7rem', fontWeight: 600,
            color: isPositive ? 'var(--teal)' : 'var(--rose)',
            background: isPositive ? 'var(--teal-light)' : 'var(--rose-light)',
            padding: '2px 8px', borderRadius: 'var(--radius-pill)',
          }}>
            {isPositive ? '+' : ''}{trend}%
          </span>
        )}
      </div>
      <div style={{
        fontSize: '1.5rem', fontWeight: 700, lineHeight: 1,
        color: 'var(--text)', fontFamily: "'Fraunces', serif",
      }}>
        {value ?? '—'}
      </div>
      <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: '4px' }}>{label}</div>
      {trendLabel && <div style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', marginTop: '2px' }}>{trendLabel}</div>}
    </div>
  );
};
