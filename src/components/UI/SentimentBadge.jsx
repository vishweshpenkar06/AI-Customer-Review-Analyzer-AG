export const SentimentBadge = ({ label, size = 'sm' }) => {
  const map = {
    positive: { cls: 'badge-positive', text: 'Positive' },
    neutral:  { cls: 'badge-neutral',  text: 'Neutral'  },
    negative: { cls: 'badge-negative', text: 'Negative' },
  };
  const info = map[label?.toLowerCase()] || map.neutral;
  return (
    <span className={`badge ${info.cls}`} style={{ fontSize: size === 'xs' ? '0.6rem' : '0.65rem' }}>
      {info.text}
    </span>
  );
};
