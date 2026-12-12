import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { businessesAPI, causesAPI } from '../services/api';
import { EmptyState } from '../components/UI/EmptyState';

const TREND = {
  worse: { label: 'getting worse', className: 'badge-danger' },
  better: { label: 'getting better', className: 'badge-success' },
  new: { label: 'new', className: 'badge-warning' },
  steady: { label: 'steady', className: 'badge-accent' },
};

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [businessId, setBusinessId] = useState(user?.business_id || null);
  const [home, setHome] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (businessId) return;
    businessesAPI.list()
      .then(({ businesses }) => setBusinessId(businesses?.[0]?.id || null))
      .catch(() => setError('Could not load your business.'));
  }, [businessId]);

  const load = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    setError('');
    try {
      setHome(await causesAPI.home(businessId));
    } catch (err) {
      setError(err.message || 'Could not load this week.');
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div className="page-content">
        <div className="eyebrow">This week</div><h1 style={{ marginBottom: '16px' }}>This week</h1>
        <div className="panel" style={{ height: '180px', opacity: 0.6 }} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-content">
        <div className="page-header"><div><div className="eyebrow">This week</div><h1>This week</h1></div></div>
        <div className="alert alert-danger">{error} <button className="btn btn-secondary btn-sm" onClick={load}>Try again</button></div>
      </div>
    );
  }

  if (!home?.reviews) {
    return (
      <div className="page-content">
        <div className="page-header"><div><div className="eyebrow">This week</div><h1>This week</h1></div></div>
        <EmptyState
          title="Add your first reviews"
          description="Paste reviews or import a CSV — or try the sample data in Settings — and this page will show what to fix first."
          action={() => navigate('/upload')}
          actionLabel="Add reviews"
        />
      </div>
    );
  }

  return (
    <div className="page-content" style={{ maxWidth: '920px' }}>
      <div className="page-header">
        <div>
          <div className="eyebrow">This week</div>
          <h1>{home.business?.name || 'Your business'}</h1>
          <p>{home.headline}</p>
        </div>
      </div>

      <section className="hero-panel stagger-1" style={{ padding: '24px', marginBottom: '18px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '10px' }}>
          <div className="stat-tile">
            <span className="label">Average rating</span>
            <span className="value">{home.rating.current ?? '—'}</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
              {home.rating.delta == null ? 'last 30 days' : `${home.rating.delta > 0 ? '+' : ''}${home.rating.delta} vs last month`}
            </span>
          </div>
          <div className="stat-tile">
            <span className="label">Need a reply</span>
            <span className="value">{home.needsReply}</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>unhappy reviews</span>
          </div>
          <div className="stat-tile">
            <span className="label">Urgent</span>
            <span className="value" style={{ color: home.urgent > 0 ? 'var(--negative)' : 'var(--positive)' }}>{home.urgent}</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>safety or hygiene</span>
          </div>
          <div className="stat-tile">
            <span className="label">Reviews</span>
            <span className="value">{home.reviews}</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
              {home.pendingAnalysis > 0 ? `${home.pendingAnalysis} awaiting analysis` : 'all analyzed'}
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px', marginTop: '18px', flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => navigate('/causes')}>See top causes</button>
          <button className="btn btn-secondary" onClick={() => navigate('/replies')}>Open replies ({home.needsReply})</button>
        </div>
      </section>

      {home.urgent > 0 && (
        <div className="alert alert-danger stagger-2" style={{ marginBottom: '18px' }}>
          <strong>{home.urgent} urgent review{home.urgent === 1 ? '' : 's'} need attention today.</strong>
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/causes')} style={{ marginLeft: 'auto' }}>Review now</button>
        </div>
      )}

      <h3 style={{ margin: '4px 4px 12px', fontSize: '1.05rem' }}>Top causes this month</h3>
      {home.causes?.length ? home.causes.map(cause => (
        <article key={cause.aspect} className="card stagger-2" style={{ padding: 0, marginBottom: '12px', overflow: 'hidden' }}>
          <div style={{ display: 'flex' }}>
            <div style={{ width: '5px', flexShrink: 0, background: 'var(--gradient-warm)' }} />
            <div style={{ padding: '18px 20px', flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'flex-start' }}>
                <div>
                  <h4 style={{ marginBottom: '3px' }}>{cause.title}</h4>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>
                    {cause.mentions} unhappy review{cause.mentions === 1 ? '' : 's'} · {Math.round(cause.share * 100)}% of negative feedback
                  </div>
                </div>
                <span className={`badge ${(TREND[cause.trend] || TREND.steady).className}`} style={{ whiteSpace: 'nowrap' }}>
                  {(TREND[cause.trend] || TREND.steady).label}
                </span>
              </div>
              {cause.quotes?.[0] && <blockquote className="quote-block" style={{ marginTop: '12px' }}>“{cause.quotes[0]}”</blockquote>}
              <button className="btn btn-ghost btn-sm" style={{ marginTop: '10px', paddingLeft: 0 }} onClick={() => navigate('/causes')}>
                See fixes →
              </button>
            </div>
          </div>
        </article>
      )) : (
        <div className="card" style={{ padding: '22px' }}>
          <p style={{ margin: 0 }}>No unhappy patterns this month. {home.positiveHighlight ? 'Guests are happy — keep doing what works.' : ''}</p>
        </div>
      )}

      {home.positiveHighlight && (
        <div className="card stagger-3" style={{ padding: '20px', marginTop: '18px' }}>
          <div className="eyebrow" style={{ marginBottom: '8px' }}>Something guests loved</div>
          <blockquote className="quote-block" style={{ borderLeftColor: 'var(--positive)', background: 'var(--positive-soft)' }}>
            “{home.positiveHighlight}”
          </blockquote>
        </div>
      )}
    </div>
  );
}
