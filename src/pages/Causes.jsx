import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { businessesAPI, causesAPI } from '../services/api';
import { EmptyState } from '../components/UI/EmptyState';

const TREND = {
  worse: { label: 'getting worse', className: 'badge-danger' },
  better: { label: 'getting better', className: 'badge-success' },
  new: { label: 'new this month', className: 'badge-warning' },
  steady: { label: 'steady', className: 'badge-accent' },
};

const STATUS_LABEL = { planned: 'Planned', doing: 'In progress', done: 'Done' };

export default function Causes() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [businessId, setBusinessId] = useState(user?.business_id || null);
  const [home, setHome] = useState(null);
  const [causes, setCauses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [fixes, setFixes] = useState({});
  const [fixBusy, setFixBusy] = useState(null);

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
      const [homeRes, listRes] = await Promise.all([
        causesAPI.home(businessId),
        causesAPI.list(businessId),
      ]);
      setHome(homeRes);
      setCauses(listRes.causes || []);
    } catch (err) {
      setError(err.message || 'Could not load causes.');
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => { load(); }, [load]);

  const runAnalysis = async () => {
    setAnalyzing(true);
    try {
      const { jobId, total } = await causesAPI.analyze(businessId);
      if (!jobId) {
        toast.success('All reviews are already analyzed.');
        setAnalyzing(false);
        await load();
        return;
      }
      toast.success(`Analyzing ${total} reviews…`);

      const poll = async () => {
        try {
          const { job } = await causesAPI.job(jobId);
          if (job.status === 'done') {
            toast.success('Analysis complete.');
            setAnalyzing(false);
            await load();
            return;
          }
          if (job.status === 'failed') {
            toast.error(job.error || 'Analysis failed. Your reviews are safe; try again.');
            setAnalyzing(false);
            return;
          }
          setTimeout(poll, 1200);
        } catch {
          setAnalyzing(false);
          toast.error('Lost track of the analysis job. Refresh in a minute.');
        }
      };
      poll();
    } catch (err) {
      toast.error(err.message || 'Could not start analysis.');
      setAnalyzing(false);
    }
  };

  const toggleCause = async (aspect) => {
    if (expanded === aspect) {
      setExpanded(null);
      return;
    }
    setExpanded(aspect);
    if (fixes[aspect]) return;
    try {
      const detail = await causesAPI.detail(businessId, aspect);
      setFixes(prev => ({ ...prev, [aspect]: detail.fixes || [] }));
    } catch {
      setFixes(prev => ({ ...prev, [aspect]: [] }));
    }
  };

  const generateFixes = async (aspect) => {
    setFixBusy(aspect);
    try {
      const result = await causesAPI.generateFixes(businessId, aspect);
      setFixes(prev => ({ ...prev, [aspect]: result.fixes || [] }));
      toast.success('Fixes ready for this cause.');
    } catch (err) {
      toast.error(err.message || 'Could not generate fixes.');
    } finally {
      setFixBusy(null);
    }
  };

  const setFixStatus = async (aspect, fixId, status) => {
    setFixBusy(fixId);
    try {
      const { fix } = await causesAPI.setFixStatus(businessId, fixId, status);
      setFixes(prev => ({
        ...prev,
        [aspect]: (prev[aspect] || []).map(f => (f.id === fixId ? fix : f)),
      }));
      toast.success(status === 'done' ? 'Marked done. We will compare the next 14 days.' : 'Fix updated.');
    } catch (err) {
      toast.error(err.message || 'Could not update fix.');
    } finally {
      setFixBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="page-content">
        <div className="page-header"><div><div className="eyebrow">This week</div><h1>What to fix first</h1></div></div>
        <div className="panel" style={{ height: '150px', marginBottom: '16px', opacity: 0.6 }} />
        {[1, 2, 3].map(i => (
          <div key={i} className="card" style={{ padding: '20px', marginBottom: '12px' }}>
            <div style={{ height: '15px', width: '42%', background: 'var(--paper-sunken)', borderRadius: '6px', marginBottom: '12px' }} />
            <div style={{ height: '11px', width: '72%', background: 'var(--paper-sunken)', borderRadius: '6px' }} />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-content">
        <div className="page-header"><div><div className="eyebrow">This week</div><h1>What to fix first</h1></div></div>
        <div className="alert alert-danger">
          {error}
          <button className="btn btn-secondary btn-sm" onClick={load}>Try again</button>
        </div>
      </div>
    );
  }

  if (!home?.reviews) {
    return (
      <div className="page-content">
        <div className="page-header"><div><div className="eyebrow">This week</div><h1>What to fix first</h1></div></div>
        <EmptyState
          title="No reviews yet"
          description="Add reviews and we will show you why customers are unhappy and what to fix first."
          action={() => navigate('/upload')}
          actionLabel="Add reviews"
        />
      </div>
    );
  }

  const pending = home.pendingAnalysis || 0;
  const topTrend = causes[0] ? (TREND[causes[0].trend] || TREND.steady) : null;

  return (
    <div className="page-content" style={{ maxWidth: '920px' }}>
      <div className="page-header">
        <div>
          <div className="eyebrow">This month</div>
          <h1>What to fix first</h1>
          <p>Why guests are unhappy, with their own words as proof.</p>
        </div>
        {pending > 0 && (
          <button className="btn btn-primary" onClick={runAnalysis} disabled={analyzing}>
            {analyzing ? 'Analyzing…' : `Analyze ${pending} new review${pending === 1 ? '' : 's'}`}
          </button>
        )}
      </div>

      <section className="hero-panel stagger-1" style={{ padding: '26px', marginBottom: '22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div>
            <div className="eyebrow" style={{ marginBottom: '8px' }}>Your headline</div>
            <h2 style={{ maxWidth: '26ch', fontSize: 'clamp(1.3rem, 2.4vw, 1.7rem)' }}>{home.headline}</h2>
          </div>
          {topTrend && <span className={`badge ${topTrend.className}`}>{topTrend.label}</span>}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '10px', marginTop: '20px' }}>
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
            <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>unhappy customers</span>
          </div>
          <div className="stat-tile">
            <span className="label">Urgent</span>
            <span className="value" style={{ color: home.urgent > 0 ? 'var(--negative)' : 'var(--positive)' }}>{home.urgent}</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>safety or hygiene</span>
          </div>
          <div className="stat-tile">
            <span className="label">Causes found</span>
            <span className="value">{causes.length}</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>ranked by impact</span>
          </div>
        </div>
      </section>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap', margin: '0 4px 12px' }}>
        <h3 style={{ fontSize: '1.05rem' }}>Top causes</h3>
        <span className="muted" style={{ fontSize: '0.78rem' }}>Impact × recency</span>
      </div>

      {causes.length === 0 ? (
        <EmptyState
          title="No unhappy patterns yet"
          description={pending > 0 ? 'Run the analysis to look for causes.' : 'When negative reviews mention the same problem, it will show up here.'}
          action={pending > 0 ? runAnalysis : undefined}
          actionLabel={pending > 0 ? 'Analyze reviews' : undefined}
        />
      ) : (
        causes.map((cause, index) => {
          const trend = TREND[cause.trend] || TREND.steady;
          const open = expanded === cause.aspect;
          const list = fixes[cause.aspect] || [];
          return (
            <article key={cause.aspect} className="card stagger-2" style={{ padding: 0, marginBottom: '12px', overflow: 'hidden' }}>
              <div style={{ display: 'flex' }}>
                <div style={{ width: '5px', flexShrink: 0, background: index === 0 ? 'var(--gradient-warm)' : 'var(--border-strong)' }} />
                <div style={{ padding: '20px', flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', gap: '12px', minWidth: 0 }}>
                      <span className="icon-tile warm" style={{ width: '36px', height: '36px' }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <h3 style={{ fontSize: '1rem', marginBottom: '4px' }}>{cause.title}</h3>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>
                          {cause.mentions} unhappy review{cause.mentions === 1 ? '' : 's'} · {Math.round(cause.share * 100)}% of negative feedback
                        </div>
                      </div>
                    </div>
                    <span className={`badge ${trend.className}`} style={{ whiteSpace: 'nowrap' }}>{trend.label}</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '16px 0 14px' }}>
                    <span className="eyebrow" style={{ letterSpacing: '0.06em' }}>Impact</span>
                    <div style={{ flex: 1, height: '7px', background: 'var(--paper-sunken)', borderRadius: '99px', overflow: 'hidden' }}>
                      <div style={{ width: `${cause.impact}%`, height: '100%', borderRadius: '99px', background: 'var(--gradient-warm)' }} />
                    </div>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--terracotta)' }}>{cause.impact}</span>
                  </div>

                  {cause.quotes?.[0] && <blockquote className="quote-block">“{cause.quotes[0]}”</blockquote>}

                  <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => toggleCause(cause.aspect)}>
                      {open ? 'Hide fixes' : 'See fixes'}
                    </button>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', alignSelf: 'center' }}>
                      {cause.trend === 'worse' ? `Up ${Math.abs(cause.trendPct)}% vs last month` : cause.trend === 'better' ? `Down ${Math.abs(cause.trendPct)}% vs last month` : 'Steady vs last month'}
                    </span>
                  </div>

                  {open && (
                    <div style={{ marginTop: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {cause.quotes.slice(1).map((quote, i) => (
                        <p key={i} className="quote-block" style={{ fontStyle: 'italic', background: 'var(--paper-sunken)', borderLeftColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}>
                          “{quote}”
                        </p>
                      ))}

                      {list.length === 0 ? (
                        <button className="btn btn-primary btn-sm" onClick={() => generateFixes(cause.aspect)} disabled={fixBusy === cause.aspect}>
                          {fixBusy === cause.aspect ? 'Finding fixes…' : 'Suggest 3 fixes'}
                        </button>
                      ) : (
                        list.map(fix => (
                          <div key={fix.id} style={{ padding: '15px 16px', border: '1px solid var(--border)', borderRadius: '14px', background: 'var(--paper-sunken)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'flex-start', marginBottom: '5px' }}>
                              <strong style={{ fontSize: '0.92rem' }}>{fix.title}</strong>
                              <span className={`badge ${fix.status === 'done' ? 'badge-success' : fix.status === 'doing' ? 'badge-warning' : 'badge-ghost'}`} style={{ fontSize: '0.6rem' }}>
                                {STATUS_LABEL[fix.status] || fix.status}
                              </span>
                            </div>
                            <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', marginBottom: '10px' }}>{fix.detail}</p>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                              <span className="badge badge-ghost" style={{ fontSize: '0.58rem' }}>Effort: {fix.effort}</span>
                              <span className="badge badge-ghost" style={{ fontSize: '0.58rem' }}>Cost: {fix.cost}</span>
                              <span className="badge badge-accent" style={{ fontSize: '0.58rem' }}>Impact: {fix.impact}</span>
                              {fix.status !== 'doing' && fix.status !== 'done' && (
                                <button className="btn btn-secondary btn-sm" onClick={() => setFixStatus(cause.aspect, fix.id, 'doing')} disabled={fixBusy === fix.id}>Start</button>
                              )}
                              {fix.status !== 'done' && (
                                <button className="btn btn-primary btn-sm" onClick={() => setFixStatus(cause.aspect, fix.id, 'done')} disabled={fixBusy === fix.id}>Mark done</button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}
