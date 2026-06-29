import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useReviews } from '../../context/ReviewContext';
import CommandPalette from '../UI/CommandPalette';
import { useKeyboardShortcuts, KeyboardShortcutsModal } from '../UI/KeyboardShortcuts';
import toast from 'react-hot-toast';

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { setExecutiveBriefing, clearChatHistory } = useReviews();
  const { showHelp, setShowHelp } = useKeyboardShortcuts();
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCmdOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const handleAction = (action) => {
    switch (action) {
      case 'regenerate-briefing':
        setExecutiveBriefing('');
        toast.success('Briefing cleared. Navigate to Dashboard to regenerate.');
        navigate('/dashboard');
        break;
      case 'clear-chat':
        clearChatHistory();
        toast.success('Chat history cleared.');
        break;
      case 'export-chat':
        toast.success('Chat export coming soon!');
        break;
      default:
        break;
    }
  };

  const getPageTitle = () => {
    switch (location.pathname) {
      case '/dashboard': return 'Command Center';
      case '/explore':   return 'Review Database';
      case '/chat':      return 'Interactive AI Chat (RAG)';
      case '/respond':   return 'Auto-Responder Queue';
      case '/generate':  return 'AI Response Generator';
      case '/analyze':   return 'Custom Analysis Templates';
      case '/trends':    return 'Heatmaps & Predictive Trends';
      case '/upload':    return 'Data Ingestion Suite';
      case '/reports':   return 'Reports & Briefings';
      case '/settings':  return 'System Preferences';
      default: return 'ReviewIQ Enterprise';
    }
  };

  return (
    <>
      <header style={{
        height: '90px', padding: '0 40px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        position: 'sticky', top: 0, zIndex: 90,
        background: 'linear-gradient(180deg, rgba(3,4,11,0.9) 0%, rgba(3,4,11,0) 100%)',
        backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
        maskImage: 'linear-gradient(to bottom, black 60%, transparent 100%)',
        WebkitMaskImage: 'linear-gradient(to bottom, black 60%, transparent 100%)',
      }}>
        <div>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700, letterSpacing: '-0.02em', margin: 0, display: 'flex', alignItems: 'center', gap: '12px' }}>
            {getPageTitle()}
            {location.pathname === '/dashboard' && (
              <span className="badge badge-ai" style={{ animation: 'pulseGlow 2s infinite' }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--accent-cyan)' }}/>
                LIVE SYSTEM
              </span>
            )}
          </h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <button
            onClick={() => setCmdOpen(true)}
            aria-label="Open command palette (Ctrl+K)"
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 'var(--radius-pill)',
              padding: '8px 16px',
              display: 'flex', alignItems: 'center', gap: '40px',
              color: 'var(--text-muted)', fontSize: '0.85rem',
              cursor: 'pointer', transition: 'all var(--transition-fast)',
              boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.3)',
            }}
            onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--text-secondary)'}
            onMouseLeave={(e) => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '1rem' }}>⌘</span> Ask AI anything...
            </span>
            <span style={{
              background: 'rgba(255,255,255,0.1)', padding: '2px 6px',
              borderRadius: '4px', fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-secondary)'
            }}>Cmd K</span>
          </button>

          <div style={{ width: '1px', height: '24px', background: 'var(--border-light)' }}></div>

          <button aria-label="Notifications" style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '1.2rem', cursor: 'pointer', position: 'relative' }}>
            🔔
            <span style={{
              position: 'absolute', top: 0, right: 0,
              width: '8px', height: '8px', borderRadius: '50%',
              background: 'var(--danger)', border: '2px solid var(--bg-deep)'
            }}/>
          </button>
        </div>
      </header>
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} onAction={handleAction} />
      <KeyboardShortcutsModal open={showHelp} onClose={() => setShowHelp(false)} />
    </>
  );
}
