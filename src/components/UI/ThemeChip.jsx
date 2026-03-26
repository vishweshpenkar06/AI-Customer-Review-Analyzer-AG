export const ThemeChip = ({ label, count, onClick }) => (
  <button
    className="pill"
    onClick={onClick}
    style={{ fontSize: '0.75rem', padding: '4px 12px' }}
    title={count ? `Mentioned ${count} times` : undefined}
  >
    {label}{count ? ` · ${count}` : ''}
  </button>
);
