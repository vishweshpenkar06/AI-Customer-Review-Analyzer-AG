import { useState, useEffect } from 'react';
import { Modal } from './Modal';

const SHORTCUTS = [
  { keys: ['Ctrl', 'K'], description: 'Open command palette' },
  { keys: ['Ctrl', '/'], description: 'Show keyboard shortcuts' },
  { keys: ['Esc'], description: 'Close modal/dialog' },
  { keys: ['↑', '↓'], description: 'Navigate command palette' },
  { keys: ['Enter'], description: 'Select item' },
];

// eslint-disable-next-line react-refresh/only-export-components
export function useKeyboardShortcuts() {
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === '/') {
        e.preventDefault();
        setShowHelp(prev => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return { showHelp, setShowHelp };
}

export function KeyboardShortcutsModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Keyboard Shortcuts" width={420}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {SHORTCUTS.map((shortcut, i) => (
          <div key={i} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '8px 0', borderBottom: i < SHORTCUTS.length - 1 ? '1px solid var(--border-dim)' : 'none',
          }}>
            <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>{shortcut.description}</span>
            <div style={{ display: 'flex', gap: '4px' }}>
              {shortcut.keys.map((key, j) => (
                <span key={j} style={{
                  padding: '3px 8px', borderRadius: '4px',
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid var(--border)',
                  fontSize: '0.75rem', fontFamily: 'JetBrains Mono, monospace',
                  color: 'var(--text-primary)', fontWeight: 600,
                }}>{key}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p style={{ marginTop: '16px', fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center' }}>
        Press <strong>Ctrl + /</strong> to toggle this help
      </p>
    </Modal>
  );
}
