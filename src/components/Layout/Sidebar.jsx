import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useReviews } from '../../context/ReviewContext';

const FREE_REVIEW_LIMIT = 50;

const navItems = [
  { to: '/dashboard',   icon: '📊', label: 'Dashboard'    },
  { to: '/upload',      icon: '📤', label: 'Upload Reviews' },
  { to: '/reviews',     icon: '🔍', label: 'Review Explorer' },
  { to: '/trends',      icon: '📈', label: 'Trends'        },
  { to: '/responses',   icon: '💬', label: 'AI Responses'  },
  { to: '/reports',     icon: '📋', label: 'Reports'       },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const { reviews } = useReviews();
  const navigate = useNavigate();
  const usagePercent = Math.min(100, Math.round((reviews.length / FREE_REVIEW_LIMIT) * 100));
  const isPro = user?.subscriptionTier === 'pro';

  const handleLogout = () => { logout(); navigate('/'); };

  return (
    <aside style={{
      width: 'var(--sidebar-width)',
      background: 'var(--bg-surface)',
      borderRight: '1px solid var(--border)',
      position: 'fixed', top: 0, left: 0, bottom: 0,
      display: 'flex', flexDirection: 'column',
      zIndex: 100,
      overflowY: 'auto',
    }}>
      {/* Logo */}
      <div style={{ padding: '20px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '36px', height: '36px', borderRadius: '10px',
            background: 'var(--gradient-accent)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 800, fontSize: '0.9rem', color: 'white',
          }}>IQ</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-primary)' }}>ReviewIQ</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>AI Review Analyzer</div>
          </div>
        </div>
      </div>

      {/* Business name */}
      {user?.businessName && (
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '2px' }}>Business</div>
          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {user.businessName}
          </div>
        </div>
      )}

      {/* Nav */}
      <nav style={{ flex: 1, padding: '12px 0' }}>
        {navItems.map(({ to, icon, label }) => (
          <NavLink
            key={to} to={to}
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: '10px',
              padding: '10px 20px', margin: '2px 8px',
              borderRadius: 'var(--radius-sm)',
              color: isActive ? 'white' : 'var(--text-secondary)',
              background: isActive ? 'var(--gradient-accent)' : 'transparent',
              fontWeight: isActive ? 600 : 400,
              fontSize: '0.875rem',
              textDecoration: 'none',
              transition: 'all var(--transition)',
              boxShadow: isActive ? '0 4px 12px rgba(99,102,241,0.3)' : 'none',
            })}
          >
            <span style={{ fontSize: '1rem' }}>{icon}</span>
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Usage Meter (Free tier) */}
      {!isPro && (
        <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Monthly Reviews</span>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: usagePercent >= 80 ? 'var(--danger)' : 'var(--text-secondary)' }}>
              {reviews.length}/{FREE_REVIEW_LIMIT}
            </span>
          </div>
          <div style={{ height: '4px', background: 'var(--border)', borderRadius: '99px', overflow: 'hidden' }}>
            <div style={{
              height: '100%', borderRadius: '99px',
              width: `${usagePercent}%`,
              background: usagePercent >= 80 ? 'var(--danger)' : 'var(--gradient-accent)',
              transition: 'width 0.5s ease',
            }}/>
          </div>
          <button
            onClick={() => navigate('/settings')}
            className="btn btn-primary btn-sm"
            style={{ width: '100%', marginTop: '12px', fontSize: '0.75rem' }}
          >
            ✨ Upgrade to Pro
          </button>
        </div>
      )}

      {/* Settings & Logout */}
      <div style={{ padding: '12px', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <NavLink to="/settings"
          style={({ isActive }) => ({
            display: 'flex', alignItems: 'center', gap: '10px',
            padding: '8px 12px', borderRadius: 'var(--radius-sm)',
            color: isActive ? 'var(--accent-light)' : 'var(--text-muted)',
            fontSize: '0.8rem', textDecoration: 'none',
            transition: 'color var(--transition)',
          })}
        >⚙️ Settings</NavLink>
        <button
          onClick={handleLogout}
          style={{
            display: 'flex', alignItems: 'center', gap: '10px',
            padding: '8px 12px', borderRadius: 'var(--radius-sm)',
            color: 'var(--text-muted)', fontSize: '0.8rem',
            background: 'none', border: 'none', cursor: 'pointer',
            textAlign: 'left', transition: 'color var(--transition)',
          }}
        >🚪 Sign out</button>
      </div>
    </aside>
  );
}
