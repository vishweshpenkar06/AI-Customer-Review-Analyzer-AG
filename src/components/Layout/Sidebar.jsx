import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

// SVG icons
const icons = {
  dashboard: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>,
  cause: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  database: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>,
  chat: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>,
  respond: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>,
  compose: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>,
  analyze: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
  trends: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
  upload: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>,
  reports: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>,
  settings: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
  menu: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>,
  close: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
};

function NavLinkItem({ link }) {
  return (
    <NavLink to={link.to}
      data-testid={`nav-${link.to.slice(1)}`}
      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
      style={({ isActive }) => ({
        display: 'flex', alignItems: 'center', gap: '11px',
        padding: '9px 12px', borderRadius: '11px',
        color: isActive ? 'var(--brand)' : 'var(--text-secondary)',
        textDecoration: 'none', fontSize: '0.89rem', fontWeight: isActive ? 700 : 500,
        background: isActive ? 'var(--brand-wash)' : 'transparent',
        boxShadow: isActive ? 'inset 3px 0 0 var(--brand)' : 'none',
        transition: 'background 0.15s ease, color 0.15s ease',
      })}
    >
      {({ isActive }) => (
        <>
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '20px', opacity: isActive ? 1 : 0.62 }}>
            {link.icon}
          </span>
          {link.label}
        </>
      )}
    </NavLink>
  );
}

export default function Sidebar() {
  const { user } = useAuth();

  const links = [
    { to: '/home',      icon: icons.dashboard, label: 'Home' },
    { to: '/causes',    icon: icons.cause,     label: 'Causes' },
    { to: '/explore',   icon: icons.database,  label: 'Reviews' },
    { to: '/replies',   icon: icons.respond,   label: 'Replies' },
  ];

  const bottomLinks = [
    { to: '/dashboard', icon: icons.dashboard, label: 'Dashboard' },
    { to: '/chat',      icon: icons.chat,      label: 'Ask' },
    { to: '/generate',  icon: icons.compose,   label: 'Compose' },
    { to: '/analyze',   icon: icons.analyze,   label: 'Analysis' },
    { to: '/trends',    icon: icons.trends,    label: 'Trends' },
    { to: '/upload',    icon: icons.upload,    label: 'Import' },
    { to: '/reports',   icon: icons.reports,   label: 'Reports' },
    { to: '/settings',  icon: icons.settings,  label: 'Settings' },
  ];

  const sidebarContent = (
    <>
      {/* Brand */}
      <div style={{ padding: '22px 20px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
          <div style={{
            width: '38px', height: '38px', borderRadius: '12px',
            background: 'var(--gradient-accent)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 700, fontSize: '0.85rem', color: 'white',
            boxShadow: '0 10px 22px -12px rgba(15,118,110,0.8)',
          }}>RQ</div>
          <div>
            <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 600, fontSize: '1.08rem', letterSpacing: '-0.025em' }}>ReviewIQ</div>
            <div style={{ fontSize: '0.67rem', color: 'var(--text-tertiary)' }}>Feedback, clarified</div>
          </div>
        </div>
      </div>

      {/* Main Nav */}
      <nav style={{ padding: '4px 12px 12px', flex: 1, display: 'flex', flexDirection: 'column', gap: '2px', overflowY: 'auto' }}>
        <div className="eyebrow" style={{ padding: '8px 12px 6px' }}>Workspace</div>
        {links.map(link => (
          <NavLinkItem key={link.to} link={link} />
        ))}
        <div className="eyebrow" style={{ padding: '18px 12px 6px' }}>More</div>
        {bottomLinks.map(link => (
          <NavLinkItem key={link.to} link={link} />
        ))}
      </nav>

      {/* User */}
      <div style={{ padding: '12px 14px 16px' }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: '10px',
          padding: '10px 12px',
          background: 'var(--paper-sunken)',
          border: '1px solid var(--border)',
          borderRadius: '14px',
        }}>
          <div style={{
            width: '32px', height: '32px', borderRadius: '10px',
            background: 'var(--paper-raised)', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            fontSize: '0.8rem', fontWeight: 700,
            border: '1px solid var(--border)',
          }}>
            {user?.businessName?.charAt(0) || 'U'}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.businessName || 'Business'}
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)' }}>
              {user?.subscriptionTier === 'pro' ? 'Pro plan' : 'Free plan'}
            </div>
          </div>
        </div>
      </div>
    </>
  );

  // Desktop: fixed sidebar
  return (
    <aside className="sidebar">
      {sidebarContent}
    </aside>
  );
}
