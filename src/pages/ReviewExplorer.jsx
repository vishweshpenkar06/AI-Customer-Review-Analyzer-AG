import { useState, useMemo } from 'react';
import { useReviews } from '../context/ReviewContext';
import { SentimentBadge } from '../components/UI/SentimentBadge';
import { ThemeChip } from '../components/UI/ThemeChip';
import { EmptyState } from '../components/UI/EmptyState';
import { useDebounce } from '../hooks/useDebounce';

export default function ReviewExplorer() {
  const { reviews, analyses } = useReviews();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTheme, setFilterTheme] = useState('ALL');
  const [filterMood, setFilterMood] = useState('ALL');
  const debouncedSearch = useDebounce(searchTerm, 300);
  
  // Advanced fast Entity Extraction mapping
  const allThemes = useMemo(() => {
    const set = new Set();
    analyses.forEach(a => (a.themes || []).forEach(t => set.add(t)));
    return Array.from(set).sort();
  }, [analyses]);

  const enrichedReviews = useMemo(() => {
    const analysisByReview = new Map(analyses.map(a => [a.reviewId, a]));
    return reviews.map(r => ({ ...r, analysis: analysisByReview.get(r.id) }))
      // createdAt is a SQLite datetime string — subtracting strings produced NaN
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }, [reviews, analyses]);

  const filtered = useMemo(() => {
    return enrichedReviews.filter(r => {
      const matchesSearch = r.rawText.toLowerCase().includes(debouncedSearch.toLowerCase());
      const matchesTheme = filterTheme === 'ALL' || (r.analysis?.themes || []).includes(filterTheme);
      const matchesMood = filterMood === 'ALL' || r.analysis?.sentimentLabel === filterMood;
      return matchesSearch && matchesTheme && matchesMood;
    });
  }, [enrichedReviews, debouncedSearch, filterTheme, filterMood]);

  return (
    <div className="page-container" style={{ padding: '0 60px 60px' }}>
      
      <div className="stagger-1" style={{ marginBottom: '32px' }}>
        <h2 style={{ fontSize: '1.2rem', color: 'var(--accent-indigo)', letterSpacing: '2px', textTransform: 'uppercase' }}>
          Every review, in one place
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          Search the exact words customers used. Filter by mood or cause.
        </p>
      </div>

      <div className="glass-panel stagger-2" style={{ padding: '24px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          <input
            type="text" className="form-input"
            placeholder="Search reviews…"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            style={{ flex: 1, minWidth: 0 }}
          />
          <select
            className="form-input"
            value={filterMood}
            onChange={e => setFilterMood(e.target.value)}
            style={{ width: '170px' }}
            aria-label="Filter by mood"
          >
            <option value="ALL">Any mood</option>
            <option value="negative">Unhappy</option>
            <option value="neutral">Mixed</option>
            <option value="positive">Happy</option>
          </select>
          <select
            className="form-input"
            value={filterTheme}
            onChange={e => setFilterTheme(e.target.value)}
            style={{ width: '200px' }}
            aria-label="Filter by cause"
          >
            <option value="ALL">All causes</option>
            {allThemes.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </div>

      <div className="stagger-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(400px, 100%), 1fr))', gap: '24px' }}>
        {filtered.length === 0 ? (
          <EmptyState
            title="No matching reviews"
            description={searchTerm || filterTheme !== 'ALL'
              ? 'Try adjusting your search or filter criteria.'
              : 'Import reviews to search what customers actually said.'}
          />
        ) : (
          filtered.map(r => (
            <div key={r.id} className="glass-panel hoverable" style={{ padding: '24px', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.reviewDate} • {r.source}</span>
                {r.analysis && <SentimentBadge score={r.analysis.sentimentScore} label={r.analysis.sentimentLabel} />}
              </div>
              
              <div style={{ fontSize: '0.95rem', color: 'var(--text)', lineHeight: 1.5, marginBottom: '20px', flex: 1 }}>
                "{r.rawText}"
              </div>

              {r.analysis && (
                <div style={{ padding: '16px', background: 'var(--paper-sunken)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--brand)', textTransform: 'uppercase', marginBottom: '8px', letterSpacing: '1px' }}>
                    Mentions
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
                    {(r.analysis.themes || []).map(t => <ThemeChip key={t} label={t} />)}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--terracotta)', textTransform: 'uppercase', marginBottom: '8px', letterSpacing: '1px' }}>
                    Feelings
                  </div>
                   <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {(r.analysis.emotions || []).map(e => <span className="badge badge-ghost" key={e}>{e}</span>)}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
