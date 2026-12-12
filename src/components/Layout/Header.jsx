import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useReviews } from '../../context/ReviewContext';
import { notificationsAPI } from '../../services/api';
import { useTheme } from '../../hooks/useTheme';
import CommandPalette from '../UI/CommandPalette';
import { useKeyboardShortcuts, KeyboardShortcutsModal } from '../UI/KeyboardShortcuts';
import toast from 'react-hot-toast';

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { reviews, analyses, responses, getStats, setExecutiveBriefing, clearChatHistory } = useReviews();
  const { showHelp, setShowHelp } = useKeyboardShortcuts();
  const { theme, toggle: toggleTheme } = useTheme();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notifs, setNotifs] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const notifRef = useRef(null);

  // Poll unread count
  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const { count } = await notificationsAPI.unread();
        if (active) setUnread(count);
      } catch { /* ignore */ }
    };
    poll();
    const id = setInterval(poll, 30000);
    return () => { active = false; clearInterval(id); };
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    if (!showNotifs) return;
    const handler = (e) => { if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifs(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showNotifs]);

  const openNotifs = async () => {
    setShowNotifs(prev => !prev);
    if (!showNotifs) {
      try {
        const { notifications } = await notificationsAPI.list();
        setNotifs(notifications);
      } catch { /* ignore */ }
    }
  };

  const markAllRead = async () => {
    try {
      await notificationsAPI.markAllRead();
      setUnread(0);
      setNotifs(n => n.map(x => ({ ...x, read: 1 })));
    } catch { /* ignore */ }
  };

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
      '/home': 'Home',
      '/replies': 'Replies',
      '/causes': 'Causes',
      '/explore': 'Reviews',
      '/chat': 'Ask',
      '/respond': 'Replies',
      '/generate': 'Compose',
      '/analyze': 'Analysis',
      '/trends': 'Trends',
      '/upload': 'Import Reviews',
      '/reports': 'Reports',
      '/settings': 'Settings',
    };
    return titles[location.pathname] || 'ReviewIQ';
  };

  return (
    <>
      <header className="app-header">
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
            className="header-search"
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

          <button
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            style={{
              background: 'none', border: 'none',
              color: 'var(--text-tertiary)', cursor: 'pointer',
              padding: '8px', borderRadius: 'var(--radius-sm)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'all 0.12s ease',
            }}
          >
            {theme === 'dark' ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            )}
          </button>

          {/* Notifications */}
          <div ref={notifRef} style={{ position: 'relative' }}>
            <button
              aria-label="Notifications"
              onClick={openNotifs}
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
              {unread > 0 && (
                <span style={{
                  position: 'absolute', top: '2px', right: '2px',
                  minWidth: '16px', height: '16px', borderRadius: '8px',
                  background: 'var(--rose)', color: 'white',
                  fontSize: '0.6rem', fontWeight: 700,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  padding: '0 4px',
                }}>{unread > 9 ? '9+' : unread}</span>
              )}
            </button>
            {showNotifs && (
              <div style={{
                position: 'absolute', top: '100%', right: 0, marginTop: '8px',
                width: '320px', maxHeight: '400px', overflowY: 'auto',
                background: 'var(--paper-raised)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)',
                zIndex: 100,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>Notifications</span>
                  {unread > 0 && (
                    <button className="btn btn-ghost btn-sm" style={{ fontSize: '0.75rem', padding: '2px 8px' }} onClick={markAllRead}>
                      Mark all read
                    </button>
                  )}
                </div>
                {notifs.length === 0 ? (
                  <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>
                    No notifications yet
                  </div>
                ) : notifs.map(n => (
                  <div key={n.id} style={{
                    padding: '12px 16px', borderBottom: '1px solid var(--border)',
                    background: n.read ? 'transparent' : 'rgba(13,148,136,0.04)',
                    cursor: 'pointer',
                  }} onClick={async () => {
                    if (!n.read) { await notificationsAPI.markRead(n.id); setUnread(u => Math.max(0, u - 1)); setNotifs(prev => prev.map(x => x.id === n.id ? { ...x, read: 1 } : x)); }
                    setShowNotifs(false);
                    navigate('/settings');
                  }}>
                    <div style={{ fontSize: '0.8rem', fontWeight: 500, marginBottom: '2px', color: 'var(--text)' }}>{n.title}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', lineHeight: 1.4 }}>{n.body}</div>
                    <div style={{ fontSize: '0.65rem', color: 'var(--text-tertiary)', marginTop: '4px' }}>{new Date(n.created_at).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} onAction={handleAction} />
      <KeyboardShortcutsModal open={showHelp} onClose={() => setShowHelp(false)} />
    </>
  );
}
