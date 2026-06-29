import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useReviews } from '../../context/ReviewContext';

export default function Sidebar() {
  const { user } = useAuth();
  const { reviews } = useReviews();
  const navigate = useNavigate();

  const links = [
    { to: '/dashboard', icon: '✦', label: 'Command Center' },
    { to: '/explore',   icon: '⊞', label: 'Review Database' },
    { to: '/chat',      icon: '🧠', label: 'Ask AI (RAG)' },
    { to: '/respond',   icon: '💬', label: 'Auto-Responder' },
    { to: '/generate',  icon: '✍', label: 'Response Generator' },
    { to: '/analyze',   icon: '🔬', label: 'Custom Analysis' },
    { to: '/trends',    icon: '∿', label: 'Heatmaps & Trends' },
  ];

  return (
    <aside style={{
      width: '280px', margin: '20px 0 20px 20px',
      display: 'flex', flexDirection: 'column',
      background: 'var(--bg-elevated)',
      backdropFilter: 'blur(30px)', WebkitBackdropFilter: 'blur(30px)',
      border: '1px solid var(--border-light)',
      borderRadius: 'var(--radius-lg)',
      boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
      position: 'relative', overflow: 'hidden', zIndex: 100,
    }}>
      {/* Glare effect */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: '100px',
        background: 'linear-gradient(180deg, rgba(255,255,255,0.03) 0%, transparent 100%)',
        pointerEvents: 'none'
      }}/>

      <div style={{ padding: '32px 24px 20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{
          width: '38px', height: '38px', borderRadius: '12px',
          background: 'var(--gradient-ai)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 900, fontSize: '1.1rem', color: '#fff',
          boxShadow: 'var(--accent-glow)'
        }}>IQ</div>
        <div style={{ fontWeight: 800, fontSize: '1.25rem', letterSpacing: '-0.03em' }}>
          Review<span style={{ color: 'var(--accent-cyan)' }}>IQ</span>
          <div style={{ fontSize: '0.65rem', color: 'var(--accent-purple)', fontWeight: 600, letterSpacing: '0.1em', marginTop: '-2px' }}>ENTERPRISE</div>
        </div>
      </div>

      <nav aria-label="Main navigation" style={{ padding: '0 16px', flex: 1, display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '16px' }}>
        {links.map(link => (
          <NavLink key={link.to} to={link.to}
            aria-label={link.label}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: '14px',
              padding: '12px 16px', borderRadius: 'var(--radius-sm)',
              color: isActive ? 'white' : 'var(--text-secondary)',
              textDecoration: 'none', fontSize: '0.95rem', fontWeight: isActive ? 600 : 500,
              background: isActive ? 'rgba(99,102,241,0.1)' : 'transparent',
              border: `1px solid ${isActive ? 'rgba(99,102,241,0.2)' : 'transparent'}`,
              boxShadow: isActive ? 'inset 2px 0 0 var(--accent-cyan), 0 4px 12px rgba(0,0,0,0.2)' : 'none',
              transition: 'all var(--transition-fast)'
            })}
          >
            <span style={{ 
              fontSize: '1.2rem', 
              color: 'var(--accent-purple)',
              filter: 'drop-shadow(0 0 8px rgba(139,92,246,0.6))',
              display: 'flex', alignItems: 'center', justifyContent: 'center', width: '24px'
            }}>{link.icon}</span>
            {link.label}
          </NavLink>
        ))}
      </nav>

      <div style={{ padding: '24px', borderTop: '1px solid var(--border-dim)' }}>
        <button className="btn btn-ai" style={{ width: '100%', marginBottom: '16px' }}
          onClick={() => navigate('/upload')}>
          + Ingest Reviews
        </button>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '36px', height: '36px', borderRadius: '50%',
            background: 'rgba(255,255,255,0.05)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', fontSize: '1rem',
            border: '1px solid var(--border-light)'
          }}>
            {user?.businessName?.charAt(0) || 'U'}
          </div>
          <div style={{ flex: 1, overflow: 'hidden' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'white', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
              {user?.businessName || 'Business Name'}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Pro Edge Plan</div>
          </div>
          <button style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.2rem' }}
            onClick={() => navigate('/settings')}>⚙</button>
        </div>
      </div>
    </aside>
  );
}
