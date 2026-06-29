import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
  { icon: '✦', label: 'Command Center', path: '/dashboard', keywords: ['home', 'overview', 'main'] },
  { icon: '⊞', label: 'Review Database', path: '/explore', keywords: ['reviews', 'browse', 'search', 'filter'] },
  { icon: '🧠', label: 'Ask AI (RAG)', path: '/chat', keywords: ['chat', 'query', 'ask', 'oracle'] },
  { icon: '💬', label: 'Auto-Responder', path: '/respond', keywords: ['draft', 'queue', 'approve'] },
  { icon: '✍', label: 'Response Generator', path: '/generate', keywords: ['write', 'compose', 'tone'] },
  { icon: '🔬', label: 'Custom Analysis', path: '/analyze', keywords: ['template', 'domain', 'specific', 'custom'] },
  { icon: '∿', label: 'Trends', path: '/trends', keywords: ['charts', 'sentiment', 'time', 'patterns'] },
  { icon: '📤', label: 'Upload Reviews', path: '/upload', keywords: ['import', 'csv', 'paste', 'ingest'] },
  { icon: '📄', label: 'Reports', path: '/reports', keywords: ['pdf', 'export', 'briefing'] },
  { icon: '⚙', label: 'Settings', path: '/settings', keywords: ['config', 'api', 'profile'] },
];

const ACTIONS = [
  { icon: '🔄', label: 'Regenerate Executive Briefing', action: 'regenerate-briefing', keywords: ['briefing', 'recon', 'summary'] },
  { icon: '🗑', label: 'Clear Chat History', action: 'clear-chat', keywords: ['reset', 'oracle'] },
  { icon: '📋', label: 'Export Chat History', action: 'export-chat', keywords: ['download', 'save'] },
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
      const searchable = [item.label, ...item.keywords, item.path || ''].join(' ').toLowerCase();
      return searchable.includes(q);
    });
  }, [query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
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
        else if (item.type === 'action') { onAction?.(item.action); onClose(); }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, allItems, selectedIndex, navigate, onClose, onAction]);

  if (!open) return null;

  return (
    <div className="cmd-k-overlay" onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: '560px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-light)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: '0 25px 60px rgba(0,0,0,0.6), 0 0 40px rgba(99,102,241,0.15)',
          overflow: 'hidden',
          animation: 'slideUpFade 0.15s ease-out',
        }}
      >
        {/* Search Input */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: '12px',
          padding: '16px 20px',
          borderBottom: '1px solid var(--border-dim)',
        }}>
          <span style={{ fontSize: '1.2rem', color: 'var(--accent-cyan)' }}>⌘</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Navigate, search, or run an action..."
            style={{
              flex: 1, background: 'none', border: 'none', outline: 'none',
              color: 'var(--text-primary)', fontSize: '1rem', fontFamily: 'inherit',
            }}
          />
          <span style={{
            fontSize: '0.7rem', color: 'var(--text-muted)',
            background: 'rgba(255,255,255,0.05)', padding: '3px 8px',
            borderRadius: '4px', border: '1px solid var(--border-dim)',
          }}>ESC</span>
        </div>

        {/* Results */}
        <div style={{ maxHeight: '340px', overflowY: 'auto', padding: '8px' }}>
          {allItems.length === 0 ? (
            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No results found
            </div>
          ) : (
            allItems.map((item, i) => (
              <div
                key={item.path || item.action}
                onClick={() => {
                  if (item.type === 'nav') { navigate(item.path); onClose(); }
                  else if (item.type === 'action') { onAction?.(item.action); onClose(); }
                }}
                onMouseEnter={() => setSelectedIndex(i)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '12px',
                  padding: '10px 14px', borderRadius: 'var(--radius-sm)',
                  cursor: 'pointer', transition: 'all 0.1s ease',
                  background: i === selectedIndex ? 'rgba(99,102,241,0.12)' : 'transparent',
                  border: `1px solid ${i === selectedIndex ? 'rgba(99,102,241,0.2)' : 'transparent'}`,
                }}
              >
                <span style={{ fontSize: '1.1rem', width: '24px', textAlign: 'center' }}>{item.icon}</span>
                <span style={{ flex: 1, fontSize: '0.9rem', fontWeight: i === selectedIndex ? 600 : 400, color: 'var(--text-primary)' }}>
                  {item.label}
                </span>
                {item.type === 'nav' && (
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace' }}>
                    {item.path}
                  </span>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '10px 20px',
          borderTop: '1px solid var(--border-dim)',
          display: 'flex', gap: '16px', fontSize: '0.7rem', color: 'var(--text-muted)',
        }}>
          <span>↑↓ Navigate</span>
          <span>↵ Select</span>
          <span>ESC Close</span>
        </div>
      </div>
    </div>
  );
}
