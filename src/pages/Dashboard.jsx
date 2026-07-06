import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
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
      background: '#fff', border: '1px solid var(--border)',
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

export default function Dashboard() {
  const { user } = useAuth();
  const { reviews, analyses, getStats, getHeatmapData, executiveBriefing, setExecutiveBriefing } = useReviews();
  const navigate = useNavigate();

  const [loadingBrief, setLoadingBrief] = useState(false);
  const stats = getStats();
  const heatmapData = getHeatmapData();

  useEffect(() => {
    if (stats?.total > 0 && !executiveBriefing && !loadingBrief && hasApiKey()) {
      setLoadingBrief(true);
      generateExecutiveBriefing(stats, reviews.slice(-5))
        .then(res => setExecutiveBriefing(res))
        .catch(console.error)
        .finally(() => setLoadingBrief(false));
    }
  }, [stats]);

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
      <div className="bento-grid">

        {/* Executive Summary */}
        <div className="glass-panel hoverable stagger-1" style={{ gridColumn: 'span 8', padding: '28px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '0.9rem', color: 'var(--text-tertiary)', fontWeight: 600 }}>
              Executive Summary
            </h3>
            {hasApiKey() && (
              <span className="badge badge-success" style={{ fontSize: '0.6rem' }}>AI Active</span>
            )}
          </div>

          {loadingBrief ? (
            <div style={{ padding: '20px', background: 'var(--paper-sunken)', borderRadius: 'var(--radius-md)' }}>
              <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>Generating summary...</p>
            </div>
          ) : (
            <div>
              <p style={{ fontSize: '1.1rem', lineHeight: 1.6, color: 'var(--text)' }}>
                {executiveBriefing || "Add your Gemini API key in Settings to enable AI-powered summaries."}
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
        <div className="glass-panel hoverable stagger-2" style={{ gridColumn: 'span 4', padding: '28px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '12px' }}>
            Critical Reviews
          </div>
          <div style={{
            fontSize: '3rem', fontWeight: 700, lineHeight: 1,
            color: stats.highRiskCount > 0 ? 'var(--rose)' : 'var(--teal)',
            fontFamily: "'Fraunces', serif",
          }}>
            {stats.highRiskCount}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)', marginTop: '8px' }}>
            {stats.highRiskCount > 0 ? 'Need immediate attention' : 'All clear'}
          </div>
        </div>

        {/* Key Metrics */}
        <div className="glass-panel stagger-3" style={{ gridColumn: 'span 12', padding: '20px 28px', display: 'flex', justifyContent: 'space-around', alignItems: 'center' }}>
          {[
            { label: 'Sentiment Score', val: stats.avgScore, color: 'var(--teal)', suffix: '/100' },
            { label: 'Total Reviews', val: stats.total, color: 'var(--text)' },
            { label: 'Positive', val: `${Math.round((stats.positive / stats.total) * 100)}%`, color: 'var(--teal)' },
            { label: 'Avg Rating', val: stats.avgRating ? `${stats.avgRating.toFixed(1)} ★` : '—', color: 'var(--amber)' },
          ].map((m, i) => (
            <div key={i} style={{ textAlign: 'center' }}>
              <div style={{
                fontSize: '1.8rem', fontWeight: 700, color: m.color,
                fontFamily: "'Fraunces', serif", letterSpacing: '-0.02em',
              }}>
                {m.val}{m.suffix || ''}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '4px' }}>
                {m.label}
              </div>
            </div>
          ))}
        </div>

        {/* Sentiment Chart */}
        <div className="glass-panel hoverable stagger-4" style={{ gridColumn: 'span 8', padding: '24px' }}>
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
        <div className="glass-panel hoverable stagger-4" style={{ gridColumn: 'span 4', padding: '24px' }}>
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

      </div>
    </div>
  );
}
