import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
  { icon: '📊', label: 'Dashboard', path: '/dashboard', keywords: ['home', 'overview', 'main', 'stats'], shortcut: 'G D' },
  { icon: '⚠️', label: 'Causes', path: '/causes', keywords: ['why', 'causes', 'problems', 'fixes', 'impact'], shortcut: 'G Q' },
  { icon: '📋', label: 'Reviews', path: '/explore', keywords: ['reviews', 'browse', 'search', 'filter'], shortcut: 'G R' },
  { icon: '🤖', label: 'Ask AI', path: '/chat', keywords: ['chat', 'query', 'ask', 'oracle', 'ai'], shortcut: 'G A' },
  { icon: '💬', label: 'Responses', path: '/respond', keywords: ['draft', 'queue', 'approve', 'auto'], shortcut: 'G S' },
  { icon: '✍️', label: 'Compose', path: '/generate', keywords: ['write', 'compose', 'tone', 'reply'], shortcut: 'G C' },
  { icon: '🔍', label: 'Analysis', path: '/analyze', keywords: ['template', 'domain', 'custom', 'deep'], shortcut: 'G N' },
  { icon: '📈', label: 'Trends', path: '/trends', keywords: ['charts', 'sentiment', 'time', 'patterns'], shortcut: 'G T' },
  { icon: '📤', label: 'Import', path: '/upload', keywords: ['import', 'csv', 'paste', 'ingest', 'upload'], shortcut: 'G I' },
  { icon: '📄', label: 'Reports', path: '/reports', keywords: ['pdf', 'export', 'briefing', 'download'], shortcut: 'G X' },
  { icon: '⚙️', label: 'Settings', path: '/settings', keywords: ['config', 'api', 'profile', 'key'], shortcut: 'G ,' },
];

const ACTIONS = [
  { icon: '🔄', label: 'Regenerate Briefing', action: 'regenerate-briefing', keywords: ['briefing', 'recon', 'summary', 'refresh'], shortcut: 'R B' },
  { icon: '🗑️', label: 'Clear Chat History', action: 'clear-chat', keywords: ['reset', 'oracle', 'clear'], shortcut: null },
  { icon: '📋', label: 'Export as PDF', action: 'export-pdf', keywords: ['download', 'save', 'pdf', 'report'], shortcut: 'E P' },
  { icon: '📊', label: 'Export as Excel', action: 'export-excel', keywords: ['download', 'xlsx', 'spreadsheet'], shortcut: 'E X' },
  { icon: '📝', label: 'Export as CSV', action: 'export-csv', keywords: ['download', 'csv', 'data'], shortcut: 'E C' },
  { icon: '🎤', label: 'Toggle Voice Input', action: 'toggle-voice', keywords: ['voice', 'speak', 'mic', 'audio'], shortcut: 'V' },
  { icon: '🚪', label: 'Logout', action: 'logout', keywords: ['sign out', 'exit'], shortcut: null },
];

export default function CommandPalette({ open, onClose, onAction }) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const { logout } = useAuth();

  const allItems = useMemo(() => {
    const items = [
      ...NAV_ITEMS.map(n => ({ ...n, type: 'nav' })),
      ...ACTIONS.map(a => ({ ...a, type: 'action' })),
    ];

    if (!query.trim()) return items;

    const q = query.toLowerCase();
    return items.filter(item => {
      const searchable = [item.label, ...item.keywords, item.path || '', item.action || ''].join(' ').toLowerCase();
      return searchable.includes(q);
    });
  }, [query]);

  useEffect(() => {
    if (open) {
      setQuery(''); // eslint-disable-line react-hooks/set-state-in-effect
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0); // eslint-disable-line react-hooks/set-state-in-effect
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIndex(i => Math.min(i + 1, allItems.length - 1)); }
      if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIndex(i => Math.max(i - 1, 0)); }
      if (e.key === 'Enter' && allItems[selectedIndex]) {
        const item = allItems[selectedIndex];
        if (item.type === 'nav') { navigate(item.path); onClose(); }
        else if (item.type === 'action') {
          if (item.action === 'logout') { logout(); onClose(); }
          else { onAction?.(item.action); onClose(); }
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, allItems, selectedIndex, navigate, onClose, onAction, logout]);

  if (!open) return null;

  return (
    <div className="cmd-k-overlay" onClick={onClose} style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
      paddingTop: '15vh',
    }}>
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: '560px',
          background: 'var(--bg-primary, #ffffff)',
          border: '1px solid var(--border)',
          borderRadius: '16px',
          boxShadow: '0 25px 60px rgba(0,0,0,0.3)',
          overflow: 'hidden',
          animation: 'cmdSlideUp 0.15s ease-out',
        }}
      >
        {/* Search Input */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: '12px',
          padding: '16px 20px',
          borderBottom: '1px solid var(--border)',
        }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/>
            <path d="m21 21-4.35-4.35"/>
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search pages, actions, or type a command..."
            style={{
              flex: 1, background: 'none', border: 'none', outline: 'none',
              color: 'var(--text)', fontSize: '1rem', fontFamily: 'inherit',
            }}
          />
          <kbd style={{
            fontSize: '0.7rem', color: 'var(--text-muted)',
            background: 'var(--bg-secondary)', padding: '4px 8px',
            borderRadius: '6px', border: '1px solid var(--border)',
            fontFamily: 'monospace',
          }}>ESC</kbd>
        </div>

        {/* Results */}
        <div style={{ maxHeight: '360px', overflowY: 'auto', padding: '8px' }}>
          {allItems.length === 0 ? (
            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No results for "{query}"
            </div>
          ) : (
            <>
              {/* Navigation Section */}
              {allItems.some(i => i.type === 'nav') && (
                <div style={{ padding: '8px 12px 4px', fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Navigation
                </div>
              )}
              {allItems.filter(i => i.type === 'nav').map((item, i) => (
                <CommandItem key={item.path} item={item} index={i} selected={i === selectedIndex} onSelect={() => { navigate(item.path); onClose(); }} onHover={() => setSelectedIndex(i)} />
              ))}

              {/* Actions Section */}
              {allItems.some(i => i.type === 'action') && (
                <div style={{ padding: '8px 12px 4px', marginTop: '4px', fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Actions
                </div>
              )}
              {allItems.filter(i => i.type === 'action').map((item, i) => {
                const idx = allItems.filter(x => x.type === 'nav').length + i;
                return (
                  <CommandItem key={item.action} item={item} index={idx} selected={idx === selectedIndex} onSelect={() => { if (item.action === 'logout') { logout(); onClose(); } else { onAction?.(item.action); onClose(); } }} onHover={() => setSelectedIndex(idx)} />
                );
              })}
            </>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '10px 20px',
          borderTop: '1px solid var(--border)',
          display: 'flex', gap: '16px', fontSize: '0.7rem', color: 'var(--text-muted)',
        }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <kbd style={{ background: 'var(--bg-secondary)', padding: '2px 6px', borderRadius: '4px', border: '1px solid var(--border)' }}>↑↓</kbd> Navigate
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <kbd style={{ background: 'var(--bg-secondary)', padding: '2px 6px', borderRadius: '4px', border: '1px solid var(--border)' }}>↵</kbd> Select
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <kbd style={{ background: 'var(--bg-secondary)', padding: '2px 6px', borderRadius: '4px', border: '1px solid var(--border)' }}>esc</kbd> Close
          </span>
        </div>
      </div>

      <style>{`
        @keyframes cmdSlideUp {
          from { opacity: 0; transform: translateY(-10px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
    </div>
  );
}

function CommandItem({ item, selected, onSelect, onHover }) {
  return (
    <div
      onClick={onSelect}
      onMouseEnter={onHover}
      style={{
        display: 'flex', alignItems: 'center', gap: '12px',
        padding: '10px 12px', borderRadius: '10px',
        cursor: 'pointer', transition: 'all 0.1s ease',
        background: selected ? 'rgba(99, 102, 241, 0.1)' : 'transparent',
      }}
    >
      <span style={{ fontSize: '1.1rem', width: '24px', textAlign: 'center' }}>{item.icon}</span>
      <span style={{ flex: 1, fontSize: '0.9rem', fontWeight: selected ? 600 : 400, color: 'var(--text)' }}>
        {item.label}
      </span>
      {item.shortcut && (
        <kbd style={{
          fontSize: '0.65rem', color: 'var(--text-muted)',
          background: 'var(--bg-secondary)', padding: '3px 6px',
          borderRadius: '4px', border: '1px solid var(--border)',
          fontFamily: 'monospace',
        }}>{item.shortcut}</kbd>
      )}
      {item.path && (
        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
          {item.path}
        </span>
      )}
    </div>
  );
}
