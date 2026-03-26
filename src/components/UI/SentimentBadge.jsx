export const SentimentBadge = ({ label, size = 'sm' }) => {
  const map = {
    positive: { cls: 'badge-positive', icon: '↑', text: 'Positive' },
    neutral:  { cls: 'badge-neutral',  icon: '→', text: 'Neutral'  },
    negative: { cls: 'badge-negative', icon: '↓', text: 'Negative' },
  };
  const info = map[label?.toLowerCase()] || map.neutral;
  return (
    <span className={`badge ${info.cls}`} style={{ fontSize: size === 'xs' ? '0.65rem' : '' }}>
      {info.icon} {info.text}
    </span>
  );
};
