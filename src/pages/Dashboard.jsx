import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useReviews } from '../context/ReviewContext';
import { useAuth } from '../context/AuthContext';
import { generateExecutiveBriefing, generateActionPlan, hasApiKey } from '../services/geminiService';
import { EmptyState } from '../components/UI/EmptyState';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  BarChart, Bar, Cell
} from 'recharts';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: 'var(--paper-raised)', border: '1px solid var(--border)',
      borderRadius: 'var(--radius-md)', padding: '10px 14px',
      fontSize: '0.8rem', boxShadow: 'var(--shadow-md)',
    }}>
      {label && <div style={{ marginBottom: '4px', color: 'var(--text-tertiary)', fontWeight: 600 }}>{label}</div>}
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color || 'var(--text-secondary)' }}>
          {p.name}: <strong style={{ color: 'var(--text)' }}>{p.value}</strong>
        </div>
      ))}
    </div>
  );
};

// Quick action button
function QuickAction({ icon, label, onClick }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px',
        padding: '16px', borderRadius: 'var(--radius-sm)',
        border: '1px solid var(--border)', background: 'var(--paper-raised)',
        color: 'var(--teal)', cursor: 'pointer', transition: 'all 0.15s ease',
        minWidth: '80px',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--teal)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--shadow-md)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = 'none'; }}
    >
      {icon}
      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>{label}</span>
    </button>
  );
}

const qaIcons = {
  upload: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>,
  chat: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>,
  compose: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>,
  trends: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
  reports: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
  causes: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
};

// Stat card
function StatCard({ label, value, color, suffix, trend }) {
  return (
    <div style={{ textAlign: 'center', padding: '12px' }}>
      <div style={{
        fontSize: '1.8rem', fontWeight: 700, color,
        fontFamily: "'Fraunces', serif", letterSpacing: '-0.02em',
      }}>
        {value}{suffix || ''}
      </div>
      <div style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '4px' }}>
        {label}
      </div>
      {trend && (
        <div style={{ fontSize: '0.65rem', color: trend > 0 ? 'var(--teal)' : 'var(--rose)', marginTop: '2px' }}>
          {trend > 0 ? '↑' : '↓'} {Math.abs(trend)}%
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { reviews, analyses, responses, chatHistory, getStats, getHeatmapData, executiveBriefing, setExecutiveBriefing } = useReviews();
  const navigate = useNavigate();

  const [loadingBrief, setLoadingBrief] = useState(false);
  const [actionPlan, setActionPlan] = useState(null);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const stats = getStats();
  const heatmapData = getHeatmapData();

  // Calculate trends (compare last 7 days vs previous 7 days)
  const now = Date.now();
  const getTrend = () => {
    if (!analyses.length) return 0;
    const week = 7 * 24 * 60 * 60 * 1000;
    const reviewById = new Map(reviews.map(r => [r.id, r]));
    const recent = analyses.filter(a => {
      const review = reviewById.get(a.reviewId);
      return review && (now - new Date(review.reviewDate).getTime()) < week;
    });
    const previous = analyses.filter(a => {
      const review = reviewById.get(a.reviewId);
      if (!review) return false;
      const age = now - new Date(review.reviewDate).getTime();
      return age >= week && age < week * 2;
    });
    
    if (!previous.length) return 0;
    const recentAvg = recent.length ? recent.reduce((s, a) => s + (a.sentimentScore || 50), 0) / recent.length : 0;
    const prevAvg = previous.reduce((s, a) => s + (a.sentimentScore || 50), 0) / previous.length;
    return Math.round(((recentAvg - prevAvg) / prevAvg) * 100);
  };

  useEffect(() => {
    if (stats?.total > 0 && !executiveBriefing && !loadingBrief && hasApiKey()) {
      setLoadingBrief(true);
      generateExecutiveBriefing(stats, reviews.slice(-5))
        .then(res => setExecutiveBriefing(res))
        .catch(console.error)
        .finally(() => setLoadingBrief(false));
    }
    // ponytail: depend on the primitive total, not the stats object — a new object
    // every render retried the AI call forever whenever generation failed
  }, [stats?.total, executiveBriefing]); // eslint-disable-line react-hooks/exhaustive-deps

  const analysisByReview = new Map(analyses.map(a => [a.reviewId, a]));
  const negativeReviews = reviews.filter(r => analysisByReview.get(r.id)?.sentimentLabel === 'negative');
  const loadActionPlan = async () => {
    setLoadingPlan(true);
    try {
      setActionPlan(await generateActionPlan(stats, negativeReviews));
    } catch {
      toast.error('Could not generate action plan.');
    } finally {
      setLoadingPlan(false);
    }
  };

  if (!reviews.length || !stats) {
    return (
      <div className="page-container stagger-1">
        <EmptyState
          icon={<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--teal)" strokeWidth="1.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>}
          title="No data yet"
          description="Upload your first reviews and the dashboard will come to life."
          action={() => navigate('/upload')}
          actionLabel="Import reviews"
        />
      </div>
    );
  }

  return (
    <div className="page-container" style={{ padding: '22px 40px 40px' }}>

      {/* Greeting */}
      <div className="stagger-1" style={{ marginBottom: '20px' }}>
        <div className="eyebrow">This week</div>
        <h1 style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2rem)', marginTop: '2px' }}>
          {new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'}
          {user?.businessName ? `, ${user.businessName}` : ''}
        </h1>
        <p style={{ color: 'var(--text-tertiary)', marginTop: '4px' }}>
          Here is what changed, and what needs you first.
        </p>
      </div>

      {/* Quick Actions */}
      <div className="stagger-1" style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
        <QuickAction icon={qaIcons.causes} label="Causes" onClick={() => navigate('/causes')} />
        <QuickAction icon={qaIcons.upload} label="Import" onClick={() => navigate('/upload')} />
        <QuickAction icon={qaIcons.chat} label="Ask AI" onClick={() => navigate('/chat')} />
        <QuickAction icon={qaIcons.compose} label="Compose" onClick={() => navigate('/generate')} />
        <QuickAction icon={qaIcons.trends} label="Trends" onClick={() => navigate('/trends')} />
        <QuickAction icon={qaIcons.reports} label="Reports" onClick={() => navigate('/reports')} />
      </div>

      <div className="bento-grid">

        {/* What stands out */}
        <div className="glass-panel hoverable stagger-2" style={{ gridColumn: 'span 8', padding: '28px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '0.9rem', color: 'var(--text-tertiary)', fontWeight: 600 }}>
              What stands out
            </h3>
            {executiveBriefing && (
              <span className="badge badge-success" style={{ fontSize: '0.6rem' }}>AI summary</span>
            )}
          </div>

          {loadingBrief ? (
            <div style={{ padding: '20px', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
              <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>Generating summary...</p>
            </div>
          ) : (
            <div>
              <p style={{ fontSize: '1.1rem', lineHeight: 1.6, color: 'var(--text)' }}>
                {executiveBriefing || "Upload reviews to enable AI-powered summaries."}
              </p>
              {stats.highRiskCount > 0 && (
                <div style={{ marginTop: '16px' }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => navigate('/respond')}>
                    See {stats.highRiskCount} {stats.highRiskCount === 1 ? 'review' : 'reviews'} to reply
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Risk Card */}
        <div className="glass-panel hoverable stagger-3" style={{ gridColumn: 'span 4', padding: '28px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '12px' }}>
            Unhappy reviews
          </div>
          <div style={{
            fontSize: '3rem', fontWeight: 700, lineHeight: 1,
            color: stats.highRiskCount > 0 ? 'var(--danger)' : 'var(--teal)',
            fontFamily: "'Fraunces', serif",
          }}>
            {stats.highRiskCount}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)', marginTop: '8px' }}>
            {stats.highRiskCount > 0 ? 'Worth a reply this week' : 'No unhappy reviews'}
          </div>
        </div>

        {/* Key Metrics */}
        <div className="glass-panel stagger-4" style={{ gridColumn: 'span 12', padding: '8px 16px', display: 'flex', justifyContent: 'space-around', alignItems: 'center', flexWrap: 'wrap' }}>
          <StatCard label="Mood score" value={stats.avgScore} color="var(--teal)" suffix="/100" trend={getTrend()} />
          <StatCard label="Total Reviews" value={stats.total} color="var(--text)" />
          <StatCard label="Positive" value={`${Math.round((stats.positive / stats.total) * 100)}%`} color="var(--teal)" />
          <StatCard label="Avg Rating" value={stats.avgRating ? `${stats.avgRating.toFixed(1)} ★` : '—'} color="var(--amber)" />
          <StatCard label="Replies written" value={responses.length} color="var(--accent)" />
          <StatCard
            label="Reply rate"
            value={reviews.length ? `${Math.round((responses.length / reviews.length) * 100)}%` : '—'}
            color="var(--teal)"
          />
          <StatCard
            label="Avg reply time"
            value={(() => {
              if (!responses.length) return '—';
              const times = responses.map(r => {
                const review = reviews.find(rv => rv.id === r.reviewId);
                if (!review) return null;
                return (r.createdAt || 0) - new Date(review.reviewDate).getTime();
              }).filter(Boolean);
              if (!times.length) return '—';
              const avgH = times.reduce((s, t) => s + t, 0) / times.length / 3600000;
              return avgH < 1 ? '<1h' : `${Math.round(avgH)}h`;
            })()}
            color="var(--accent)"
          />
        </div>

        {/* Fix list */}
        <div className="glass-panel hoverable" style={{ gridColumn: 'span 12', padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '12px' }}>
            <h3 style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', fontWeight: 600 }}>
              Fix list {negativeReviews.length > 0 && `· ${negativeReviews.length} negative review${negativeReviews.length !== 1 ? 's' : ''}`}
            </h3>
            {!actionPlan && (
              <button className="btn btn-secondary btn-sm" onClick={loadActionPlan} disabled={loadingPlan}>
                {loadingPlan ? <><span className="spinner" style={{ width: '14px', height: '14px', borderWidth: '2px' }} /> Consulting…</> : 'Generate this week\u2019s fixes'}
              </button>
            )}
          </div>
          {loadingPlan && !actionPlan ? (
            <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>Turning complaints into a to-do list…</p>
          ) : actionPlan?.length ? (
            <ol style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {actionPlan.map((r, i) => (
                <li key={i} style={{ fontSize: '0.875rem', lineHeight: 1.5 }}>
                  <span style={{ fontWeight: 600 }}>{r.title}</span>
                  {' '}<span style={{ color: 'var(--text-secondary)' }}>— {r.detail}</span>
                  {r.impact === 'high' && <span className="badge badge-danger" style={{ marginLeft: '8px', fontSize: '0.55rem' }}>High impact</span>}
                </li>
              ))}
            </ol>
          ) : actionPlan ? (
            <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>No action items — feedback looks healthy.</p>
          ) : (
            <p style={{ color: 'var(--text-tertiary)', fontSize: '0.8rem' }}>
              Get 3–5 concrete fixes based on your negative reviews — takes one click.
            </p>
          )}
        </div>

        {/* Sentiment Chart */}
        <div className="glass-panel hoverable stagger-5" style={{ gridColumn: 'span 8', padding: '24px' }}>
          <h3 style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: '20px' }}>
            Mood over time
          </h3>
          <div style={{ height: '200px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={heatmapData}>
                <defs>
                  <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0d9488" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#0d9488" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 11}} dy={8}/>
                <YAxis domain={[0,100]} axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 11}} dx={-8}/>
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="avgScore" stroke="#0d9488" strokeWidth={2} fillOpacity={1} fill="url(#colorScore)" dot={{ fill: '#0d9488', r: 3 }} name="Score" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top causes */}
        <div className="glass-panel hoverable stagger-6" style={{ gridColumn: 'span 4', padding: '24px' }}>
          <h3 style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: '20px' }}>
            Top causes
          </h3>
          <div style={{ height: '200px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.topThemes.slice(0, 5)} layout="vertical" margin={{ left: 0, right: 0 }}>
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" width={85} axisLine={false} tickLine={false} tick={{fill: 'var(--text)', fontSize: 11}} />
                <Tooltip cursor={{fill: 'rgba(0,0,0,0.02)'}} content={<CustomTooltip/>} />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {stats.topThemes.slice(0, 5).map((_, index) => (
                    <Cell key={`cell-${index}`} fill={index === 0 ? '#0d9488' : '#d1d5db'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="glass-panel stagger-7" style={{ gridColumn: 'span 6', padding: '24px' }}>
          <h3 style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: '16px' }}>
            Recent Activity
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '200px', overflowY: 'auto' }}>
            {reviews.slice(-5).reverse().map((review, i) => {
              const analysis = analyses.find(a => a.reviewId === review.id);
              const label = analysis?.sentimentLabel;
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px', borderRadius: '8px', background: 'var(--paper-sunken)' }}>
                  <div style={{
                    width: '8px', height: '32px', borderRadius: '4px', flexShrink: 0,
                    background: label === 'positive' ? 'var(--teal)' :
                               label === 'negative' ? 'var(--rose)' : 'var(--amber)',
                  }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.8rem', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {review.rawText?.substring(0, 50)}...
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>
                      {review.reviewDate} · {review.starRating ? `${review.starRating}★` : '—'}
                    </div>
                  </div>
                </div>
              );
            })}
            {reviews.length === 0 && (
              <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>
                No reviews yet
              </div>
            )}
          </div>
        </div>

        {/* Chat History */}
        <div className="glass-panel stagger-8" style={{ gridColumn: 'span 6', padding: '24px' }}>
          <h3 style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: '16px' }}>
            Recent questions
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '200px', overflowY: 'auto' }}>
            {chatHistory.slice(-5).reverse().map((msg, i) => (
              <div key={i} style={{ padding: '10px', borderRadius: '8px', background: msg.role === 'user' ? 'var(--teal-bg)' : 'var(--paper-sunken)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', marginBottom: '4px', textTransform: 'uppercase' }}>
                  {msg.role === 'user' ? 'You' : 'AI'}
                </div>
                <div style={{ fontSize: '0.8rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {msg.text?.substring(0, 80)}...
                </div>
              </div>
            ))}
            {chatHistory.length === 0 && (
              <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>
                No conversations yet. Try the Ask AI page!
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
