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
  const debouncedSearch = useDebounce(searchTerm, 300);
  
  // Advanced fast Entity Extraction mapping
  const allThemes = useMemo(() => {
    const set = new Set();
    analyses.forEach(a => (a.themes || []).forEach(t => set.add(t)));
    return Array.from(set).sort();
  }, [analyses]);

  const enrichedReviews = useMemo(() => {
    return reviews.map(r => {
      const analysis = analyses.find(a => a.reviewId === r.id);
      return { ...r, analysis };
    }).sort((a,b) => b.createdAt - a.createdAt);
  }, [reviews, analyses]);

  const filtered = useMemo(() => {
    return enrichedReviews.filter(r => {
      const matchesSearch = r.rawText.toLowerCase().includes(debouncedSearch.toLowerCase());
      const matchesTheme = filterTheme === 'ALL' || (r.analysis?.themes || []).includes(filterTheme);
      return matchesSearch && matchesTheme;
    });
  }, [enrichedReviews, debouncedSearch, filterTheme]);

  return (
    <div className="page-container" style={{ padding: '0 60px 60px' }}>
      
      <div className="stagger-1" style={{ marginBottom: '32px' }}>
        <h2 style={{ fontSize: '1.2rem', color: 'var(--accent-indigo)', letterSpacing: '2px', textTransform: 'uppercase' }}>
          Entity Extraction & Database
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          Deep-filter through raw data unified with AI metadata and entity tagging.
        </p>
      </div>

      <div className="glass-panel stagger-2" style={{ padding: '24px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          <input
            type="text" className="form-input"
            placeholder="Search raw verbatim..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            style={{ flex: 1, minWidth: 0 }}
          />
          <select 
            className="form-input" 
            value={filterTheme} 
            onChange={e => setFilterTheme(e.target.value)}
            style={{ width: '240px', background: 'rgba(0,0,0,0.6)' }}
          >
            <option value="ALL">All Extracted Entities</option>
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
              : 'Import reviews to explore them with AI-powered entity extraction.'}
          />
        ) : (
          filtered.map(r => (
            <div key={r.id} className="glass-panel hoverable" style={{ padding: '24px', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.reviewDate} • {r.platformLabel}</span>
                {r.analysis && <SentimentBadge score={r.analysis.sentimentScore} label={r.analysis.sentimentLabel} />}
              </div>
              
              <div style={{ fontSize: '0.95rem', color: 'white', lineHeight: 1.5, marginBottom: '20px', flex: 1 }}>
                "{r.rawText}"
              </div>

              {r.analysis && (
                <div style={{ padding: '16px', background: 'rgba(0,0,0,0.4)', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--accent-cyan)', textTransform: 'uppercase', marginBottom: '8px', letterSpacing: '1px' }}>
                    AI Entity Extraction
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
                    {(r.analysis.themes || []).map(t => <ThemeChip key={t} label={t} />)}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--accent-purple)', textTransform: 'uppercase', marginBottom: '8px', letterSpacing: '1px' }}>
                    Emotional Velocity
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
