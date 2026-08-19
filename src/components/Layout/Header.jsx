import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useReviews } from '../../context/ReviewContext';
import CommandPalette from '../UI/CommandPalette';
import { useKeyboardShortcuts, KeyboardShortcutsModal } from '../UI/KeyboardShortcuts';
import toast from 'react-hot-toast';

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { reviews, analyses, responses, getStats, setExecutiveBriefing, clearChatHistory } = useReviews();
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

  const handleAction = async (action) => {
    const stats = getStats();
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
      case 'export-pdf': {
        if (!reviews.length) { toast.error('No data to export.'); break; }
        const { downloadPDF } = await import('../../services/exportService');
        await downloadPDF({ reviews, analyses, stats, businessName: user?.businessName });
        toast.success('PDF exported!');
        break;
      }
      case 'export-excel': {
        if (!reviews.length) { toast.error('No data to export.'); break; }
        const { downloadExcel } = await import('../../services/exportService');
        await downloadExcel({ reviews, analyses, stats, responses });
        toast.success('Excel exported!');
        break;
      }
      case 'export-csv': {
        if (!reviews.length) { toast.error('No data to export.'); break; }
        const { downloadCSV } = await import('../../services/exportService');
        downloadCSV(reviews, analyses);
        toast.success('CSV exported!');
        break;
      }
      case 'toggle-voice':
        toast('Voice input available on Ask AI page', { icon: '🎤' });
        navigate('/chat');
        break;
      case 'logout':
        // Handled in CommandPalette
        break;
      default:
        break;
    }
  };

  const getPageTitle = () => {
    const titles = {
      '/dashboard': 'Dashboard',
      '/explore': 'Review Database',
      '/chat': 'Ask AI',
      '/respond': 'Auto-Responder',
      '/generate': 'Compose Response',
      '/analyze': 'Custom Analysis',
      '/trends': 'Trends',
      '/upload': 'Import Reviews',
      '/reports': 'Reports',
      '/settings': 'Settings',
    };
    return titles[location.pathname] || 'ReviewIQ';
  };

  return (
    <>
      <header style={{
        height: '64px', padding: '0 32px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        borderBottom: '1px solid var(--border)',
        background: '#ffffff',
        position: 'sticky', top: 0, zIndex: 90,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 600, margin: 0, letterSpacing: '-0.01em' }}>
            {getPageTitle()}
          </h1>
          {location.pathname === '/dashboard' && (
            <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>
              Live
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Search trigger */}
          <button
            onClick={() => setCmdOpen(true)}
            aria-label="Open command palette (Ctrl+K)"
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '7px 14px', borderRadius: 'var(--radius-md)',
              background: 'var(--paper-sunken)',
              border: '1px solid var(--border)',
              color: 'var(--text-tertiary)', fontSize: '0.8rem',
              cursor: 'pointer', transition: 'all 0.12s var(--ease)',
              fontFamily: "'DM Sans', sans-serif",
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--border-strong)'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-tertiary)'; }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            Search...
            <span style={{
              marginLeft: '24px',
              padding: '1px 5px', borderRadius: '3px',
              background: 'rgba(0,0,0,0.06)',
              fontSize: '0.65rem', fontFamily: 'monospace',
            }}>&#8984;K</span>
          </button>

          {/* Notifications */}
          <button
            aria-label="Notifications"
            style={{
              background: 'none', border: 'none',
              color: 'var(--text-tertiary)', cursor: 'pointer',
              padding: '6px', borderRadius: 'var(--radius-sm)',
              transition: 'all 0.12s var(--ease)',
              position: 'relative',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--paper-sunken)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            <span style={{
              position: 'absolute', top: '4px', right: '4px',
              width: '6px', height: '6px', borderRadius: '50%',
              background: 'var(--rose)',
            }}/>
          </button>
        </div>
      </header>
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} onAction={handleAction} />
      <KeyboardShortcutsModal open={showHelp} onClose={() => setShowHelp(false)} />
    </>
  );
}
