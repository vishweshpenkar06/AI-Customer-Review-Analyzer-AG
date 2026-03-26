export const SkeletonCard = ({ lines = 3, height = 80 }) => (
  <div className="card" style={{ padding: '20px' }}>
    <div className="skeleton" style={{ height: '16px', width: '40%', marginBottom: '12px' }}/>
    {Array.from({ length: lines }).map((_, i) => (
      <div key={i} className="skeleton" style={{
        height: '12px', width: `${70 + Math.random() * 30}%`, marginBottom: '8px',
      }}/>
    ))}
    {height > 40 && <div className="skeleton" style={{ height: `${height - 60}px`, marginTop: '12px' }}/>}
  </div>
);

export const LoadingSpinner = ({ size = 24, label }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-muted)' }}>
    <div className="spinner" style={{ width: size, height: size }}/>
    {label && <span style={{ fontSize: '0.875rem' }}>{label}</span>}
  </div>
);
