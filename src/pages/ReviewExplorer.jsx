import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useReviews } from '../context/ReviewContext';
import { SentimentBadge } from '../components/UI/SentimentBadge';
import { ThemeChip } from '../components/UI/ThemeChip';
import { EmptyState } from '../components/UI/EmptyState';

const PAGE_SIZE = 20;

export default function ReviewExplorer() {
  const { reviews, analyses } = useReviews();
  const navigate = useNavigate();
  const [search, setSearch]       = useState('');
  const [sentiment, setSentiment] = useState('all');
  const [platform, setPlatform]   = useState('all');
  const [page, setPage]           = useState(1);
  const [expanded, setExpanded]   = useState(null);

  const platforms = [...new Set(reviews.map(r => r.platformLabel))].filter(Boolean);

  const filtered = reviews.filter(r => {
    if (search && !r.rawText.toLowerCase().includes(search.toLowerCase())) return false;
    const analysis = analyses.find(a => a.reviewId === r.id);
    if (sentiment !== 'all' && analysis?.sentimentLabel !== sentiment) return false;
    if (platform !== 'all' && r.platformLabel !== platform) return false;
    return true;
  }).reverse();

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (!reviews.length) {
    return (
      <div className="page-content">
        <div className="page-header"><h1>Review Explorer</h1></div>
        <EmptyState icon="🔍" title="No reviews yet"
          description="Upload reviews to explore them here with filters and full AI analysis."
          action={() => navigate('/upload')} actionLabel="Upload reviews →"/>
      </div>
    );
  }

  const StarRating = ({ rating }) => {
    if (!rating) return null;
    return (
      <div className="stars">
        {[1,2,3,4,5].map(s => (
          <span key={s} style={{ color: s <= rating ? 'var(--warning)' : 'var(--text-muted)' }}>★</span>
        ))}
      </div>
    );
  };

  return (
    <div className="page-content">
      <div className="page-header">
        <h1>Review Explorer</h1>
        <p>{filtered.length} of {reviews.length} reviews</p>
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: '16px 20px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input id="search-reviews" type="text" className="form-input"
            placeholder="🔍 Search reviews…" value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            style={{ width: '220px' }}/>

          <div className="pill-group">
            {['all', 'positive', 'neutral', 'negative'].map(s => (
              <button key={s} className={`pill ${sentiment === s ? 'active' : ''}`}
                onClick={() => { setSentiment(s); setPage(1); }}
                style={{ textTransform: 'capitalize' }}>{s}</button>
            ))}
          </div>

          {platforms.length > 1 && (
            <select className="form-select" value={platform}
              onChange={e => { setPlatform(e.target.value); setPage(1); }}
              style={{ width: 'auto' }}>
              <option value="all">All platforms</option>
              {platforms.map(p => <option key={p}>{p}</option>)}
            </select>
          )}
        </div>
      </div>

      {/* Review Cards */}
      {paged.length === 0 ? (
        <EmptyState icon="🔍" title="No reviews match" description="Try adjusting your filters or search term."/>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
          {paged.map(review => {
            const analysis = analyses.find(a => a.reviewId === review.id);
            const isExpanded = expanded === review.id;
            return (
              <div key={review.id} className="card"
                style={{
                  padding: '0', overflow: 'hidden',
                  borderColor: isExpanded ? 'var(--border-accent)' : 'var(--border)',
                  transition: 'border-color var(--transition)',
                }}
              >
                {/* Summary Row */}
                <div
                  style={{
                    padding: '16px 20px', cursor: 'pointer',
                    display: 'flex', gap: '14px', alignItems: 'flex-start',
                  }}
                  onClick={() => setExpanded(isExpanded ? null : review.id)}
                >
                  {/* Star rating column */}
                  <div style={{ minWidth: '80px', textAlign: 'center' }}>
                    {review.starRating ? <StarRating rating={review.starRating}/> :
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>No rating</span>}
                  </div>

                  {/* Text */}
                  <div style={{ flex: 1 }}>
                    <p style={{
                      fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.5,
                      overflow: 'hidden', display: '-webkit-box',
                      WebkitLineClamp: isExpanded ? 'unset' : 2, WebkitBoxOrient: 'vertical',
                    }}>
                      {review.rawText}
                    </p>
                  </div>

                  {/* Badges */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end', minWidth: '120px' }}>
                    {analysis && <SentimentBadge label={analysis.sentimentLabel} size="xs"/>}
                    <span className="badge badge-info" style={{ fontSize: '0.65rem' }}>{review.platformLabel}</span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{review.reviewDate}</span>
                  </div>

                  <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '2px' }}>
                    {isExpanded ? '▲' : '▼'}
                  </span>
                </div>

                {/* Expanded Detail */}
                {isExpanded && analysis && (
                  <div style={{
                    padding: '0 20px 20px 20px',
                    borderTop: '1px solid var(--border)',
                    animation: 'fadeIn 0.2s ease',
                  }}>
                    <div style={{ paddingTop: '16px', display: 'flex', gap: '24px', flexWrap: 'wrap' }}>
                      {/* Themes */}
                      {analysis.themes?.length > 0 && (
                        <div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Topics</div>
                          <div className="pill-group">
                            {analysis.themes.map(t => <ThemeChip key={t} label={t}/>)}
                          </div>
                        </div>
                      )}
                      {/* Emotions */}
                      {analysis.emotions?.length > 0 && (
                        <div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Emotions</div>
                          <div className="pill-group">
                            {analysis.emotions.map(e => (
                              <span key={e} className="badge badge-accent" style={{ fontSize: '0.7rem' }}>{e}</span>
                            ))}
                          </div>
                        </div>
                      )}
                      {/* Key Phrases */}
                      {analysis.keyPhrases?.length > 0 && (
                        <div style={{ flex: 1, minWidth: '200px' }}>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Key Phrases</div>
                          {analysis.keyPhrases.map(p => (
                            <div key={p} style={{
                              fontSize: '0.8rem', color: 'var(--text-secondary)', padding: '4px 10px',
                              background: 'var(--bg-glass)', borderRadius: 'var(--radius-sm)',
                              border: '1px solid var(--border)', marginBottom: '4px',
                              display: 'inline-block', marginRight: '4px',
                            }}>"{p}"</div>
                          ))}
                        </div>
                      )}
                    </div>
                    {/* Score */}
                    <div style={{ marginTop: '14px', display: 'flex', gap: '12px', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        Sentiment score: <strong style={{ color: 'var(--text-primary)' }}>{analysis.sentimentScore}/100</strong>
                      </div>
                      <button className="btn btn-secondary btn-sm"
                        onClick={() => navigate('/responses', { state: { reviewId: review.id } })}>
                        💬 Generate Response
                      </button>
                    </div>
                  </div>
                )}
                {isExpanded && !analysis && (
                  <div style={{ padding: '12px 20px 16px', borderTop: '1px solid var(--border)' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      ⚠️ This review hasn't been analyzed yet. Re-upload with API key set.
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginBottom: '24px' }}>
          <button className="btn btn-secondary btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
          <span style={{ padding: '6px 12px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Page {page} of {totalPages}
          </span>
          <button className="btn btn-secondary btn-sm" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next →</button>
        </div>
      )}
    </div>
  );
}
