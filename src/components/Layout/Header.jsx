import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useReviews } from '../../context/ReviewContext';

const PAGE_TITLES = {
  '/dashboard':  { title: 'Dashboard',       icon: '📊' },
  '/upload':     { title: 'Upload Reviews',  icon: '📤' },
  '/reviews':    { title: 'Review Explorer', icon: '🔍' },
  '/trends':     { title: 'Trends',          icon: '📈' },
  '/responses':  { title: 'AI Responses',    icon: '💬' },
  '/reports':    { title: 'Reports',         icon: '📋' },
  '/settings':   { title: 'Settings',        icon: '⚙️' },
};

export default function Header() {
  const { user } = useAuth();
  const { isAnalyzing, analyzeProgress } = useReviews();
  const location = useLocation();
  const navigate = useNavigate();
  const page = PAGE_TITLES[location.pathname] || { title: 'ReviewIQ', icon: '🧠' };

  return (
    <header style={{
      height: 'var(--header-height)',
      background: 'rgba(17, 24, 39, 0.9)',
      borderBottom: '1px solid var(--border)',
      backdropFilter: 'blur(12px)',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 32px',
      position: 'sticky', top: 0, zIndex: 50,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <span style={{ fontSize: '1.3rem' }}>{page.icon}</span>
        <h1 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0 }}>{page.title}</h1>
        {isAnalyzing && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            padding: '4px 12px', borderRadius: '99px',
            background: 'rgba(99,102,241,0.15)',
            border: '1px solid rgba(99,102,241,0.3)',
          }}>
            <div className="spinner" style={{ width: '14px', height: '14px', borderWidth: '2px' }}/>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-light)', fontWeight: 600 }}>
              Analyzing {analyzeProgress.current > 0
                ? `${analyzeProgress.current}/${analyzeProgress.total}`
                : 'reviews'}…
            </span>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button
          onClick={() => navigate('/upload')}
          className="btn btn-primary btn-sm"
          style={{ gap: '6px' }}
        >
          + Add Reviews
        </button>

        {/* Avatar */}
        <div
          onClick={() => navigate('/settings')}
          style={{
            width: '36px', height: '36px', borderRadius: '50%',
            background: 'var(--gradient-accent)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 700, fontSize: '0.85rem', color: 'white',
            cursor: 'pointer',
            border: '2px solid var(--border)',
          }}
          title={user?.email}
        >
          {(user?.businessName || user?.email || 'U')[0].toUpperCase()}
        </div>
      </div>
    </header>
  );
}
