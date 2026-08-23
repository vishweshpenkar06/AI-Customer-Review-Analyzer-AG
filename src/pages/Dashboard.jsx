import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useReviews } from '../context/ReviewContext';
import { generateExecutiveBriefing, hasApiKey } from '../services/geminiService';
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
function QuickAction({ icon, label, onClick, color = 'var(--bg-secondary)' }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px',
        padding: '16px', borderRadius: 'var(--radius-sm)',
        border: '1px solid var(--border)', background: color,
        cursor: 'pointer', transition: 'all 0.15s ease',
        minWidth: '80px',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--teal)'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = 'none'; }}
    >
      <span style={{ fontSize: '1.5rem' }}>{icon}</span>
      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>{label}</span>
    </button>
  );
}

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
  const { reviews, analyses, responses, chatHistory, getStats, getHeatmapData, executiveBriefing, setExecutiveBriefing } = useReviews();
  const navigate = useNavigate();

  const [loadingBrief, setLoadingBrief] = useState(false);
  const stats = getStats();
  const heatmapData = getHeatmapData();

  // Calculate trends (compare last 7 days vs previous 7 days)
  const now = Date.now(); // eslint-disable-line react-hooks/purity
  const getTrend = () => {
    if (!analyses.length) return 0;
    const week = 7 * 24 * 60 * 60 * 1000;
    const recent = analyses.filter(a => {
      const review = reviews.find(r => r.id === a.reviewId);
      return review && (now - new Date(review.reviewDate).getTime()) < week;
    });
    const previous = analyses.filter(a => {
      const review = reviews.find(r => r.id === a.reviewId);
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
  }, [stats]); // eslint-disable-line react-hooks/exhaustive-deps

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
    <div className="page-container" style={{ padding: '0 40px 40px' }}>
      
      {/* Quick Actions */}
      <div className="stagger-1" style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
        <QuickAction icon="📤" label="Import" onClick={() => navigate('/upload')} />
        <QuickAction icon="🤖" label="Ask AI" onClick={() => navigate('/chat')} />
        <QuickAction icon="✍️" label="Compose" onClick={() => navigate('/generate')} />
        <QuickAction icon="📊" label="Trends" onClick={() => navigate('/trends')} />
        <QuickAction icon="📋" label="Reports" onClick={() => navigate('/reports')} />
      </div>

      <div className="bento-grid">

        {/* Executive Summary */}
        <div className="glass-panel hoverable stagger-2" style={{ gridColumn: 'span 8', padding: '28px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '0.9rem', color: 'var(--text-tertiary)', fontWeight: 600 }}>
              Executive Summary
            </h3>
            {hasApiKey() && (
              <span className="badge badge-success" style={{ fontSize: '0.6rem' }}>AI Active</span>
            )}
          </div>

          {loadingBrief ? (
            <div style={{ padding: '20px', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
              <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>Generating summary...</p>
            </div>
          ) : (
            <div>
              <p style={{ fontSize: '1.1rem', lineHeight: 1.6, color: 'var(--text)' }}>
                {executiveBriefing || "Add a HuggingFace API key in Settings to enable AI-powered summaries."}
              </p>
              {stats.highRiskCount > 0 && (
                <div style={{ marginTop: '16px' }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => navigate('/respond')}>
                    Review {stats.highRiskCount} critical {stats.highRiskCount === 1 ? 'review' : 'reviews'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Risk Card */}
        <div className="glass-panel hoverable stagger-3" style={{ gridColumn: 'span 4', padding: '28px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '12px' }}>
            Critical Reviews
          </div>
          <div style={{
            fontSize: '3rem', fontWeight: 700, lineHeight: 1,
            color: stats.highRiskCount > 0 ? 'var(--danger)' : 'var(--teal)',
            fontFamily: "'Fraunces', serif",
          }}>
            {stats.highRiskCount}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)', marginTop: '8px' }}>
            {stats.highRiskCount > 0 ? 'Need immediate attention' : 'All clear'}
          </div>
        </div>

        {/* Key Metrics */}
        <div className="glass-panel stagger-4" style={{ gridColumn: 'span 12', padding: '8px 16px', display: 'flex', justifyContent: 'space-around', alignItems: 'center', flexWrap: 'wrap' }}>
          <StatCard label="Sentiment Score" value={stats.avgScore} color="var(--teal)" suffix="/100" trend={getTrend()} />
          <StatCard label="Total Reviews" value={stats.total} color="var(--text)" />
          <StatCard label="Positive" value={`${Math.round((stats.positive / stats.total) * 100)}%`} color="var(--teal)" />
          <StatCard label="Avg Rating" value={stats.avgRating ? `${stats.avgRating.toFixed(1)} ★` : '—'} color="var(--amber)" />
          <StatCard label="AI Responses" value={responses.length} color="var(--accent)" />
          <StatCard
            label="Response Rate"
            value={reviews.length ? `${Math.round((responses.length / reviews.length) * 100)}%` : '—'}
            color="var(--teal)"
          />
          <StatCard
            label="Avg Response Time"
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

        {/* Sentiment Chart */}
        <div className="glass-panel hoverable stagger-5" style={{ gridColumn: 'span 8', padding: '24px' }}>
          <h3 style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: '20px' }}>
            Sentiment Over Time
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

        {/* Top Themes */}
        <div className="glass-panel hoverable stagger-6" style={{ gridColumn: 'span 4', padding: '24px' }}>
          <h3 style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: '20px' }}>
            Top Themes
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
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px', borderRadius: '8px', background: 'var(--bg-secondary)' }}>
                  <div style={{
                    width: '32px', height: '32px', borderRadius: '8px',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: analysis?.sentimentLabel === 'positive' ? 'rgba(16,185,129,0.1)' :
                               analysis?.sentimentLabel === 'negative' ? 'rgba(244,63,94,0.1)' : 'rgba(245,158,11,0.1)',
                    fontSize: '0.9rem',
                  }}>
                    {analysis?.sentimentLabel === 'positive' ? '😊' : analysis?.sentimentLabel === 'negative' ? '😟' : '😐'}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.8rem', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {review.rawText?.substring(0, 50)}...
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      {review.reviewDate} · {review.starRating}★
                    </div>
                  </div>
                </div>
              );
            })}
            {reviews.length === 0 && (
              <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                No reviews yet
              </div>
            )}
          </div>
        </div>

        {/* Chat History */}
        <div className="glass-panel stagger-8" style={{ gridColumn: 'span 6', padding: '24px' }}>
          <h3 style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: '16px' }}>
            AI Conversations
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '200px', overflowY: 'auto' }}>
            {chatHistory.slice(-5).reverse().map((msg, i) => (
              <div key={i} style={{ padding: '10px', borderRadius: '8px', background: msg.role === 'user' ? 'rgba(99,102,241,0.05)' : 'var(--bg-secondary)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase' }}>
                  {msg.role === 'user' ? 'You' : 'AI'}
                </div>
                <div style={{ fontSize: '0.8rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {msg.text?.substring(0, 80)}...
                </div>
              </div>
            ))}
            {chatHistory.length === 0 && (
              <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                No conversations yet. Try the Ask AI page!
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
