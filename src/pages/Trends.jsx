import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useReviews } from '../context/ReviewContext';
import { EmptyState } from '../components/UI/EmptyState';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
  CartesianGrid, ResponsiveContainer, Legend, PieChart, Pie, Cell,
} from 'recharts';

const COLORS = {
  positive: '#10B981',
  neutral: '#F59E0B',
  negative: '#F43F5E',
  cyan: '#00F0FF',
  indigo: '#6366F1',
  purple: '#8B5CF6',
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: 'rgba(10,12,22,0.9)', backdropFilter: 'blur(16px)',
      border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px',
      padding: '10px 14px', fontSize: '0.8rem',
    }}>
      {label && <div style={{ marginBottom: '4px', color: 'var(--text-muted)' }}>{label}</div>}
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color || 'var(--text-secondary)' }}>
          {p.name}: <strong style={{ color: 'white' }}>{p.value}</strong>
        </div>
      ))}
    </div>
  );
};

export default function Trends() {
  const { reviews, analyses, getStats, getTrendData } = useReviews();
  const navigate = useNavigate();
  const [selectedChart, setSelectedChart] = useState('all');

  const stats = getStats();
  const trendData = useMemo(() => getTrendData().filter(d => d.total > 0), [getTrendData]);

  // Rating Distribution
  const ratingDistribution = useMemo(() => {
    const dist = [0, 0, 0, 0, 0];
    reviews.forEach(r => {
      if (r.starRating && r.starRating >= 1 && r.starRating <= 5) {
        dist[r.starRating - 1]++;
      }
    });
    return dist.map((count, i) => ({ rating: `${i + 1}★`, count, fill: i < 2 ? COLORS.negative : i < 3 ? COLORS.neutral : COLORS.positive }));
  }, [reviews]);

  // Sentiment Distribution Pie
  const sentimentPie = useMemo(() => {
    if (!stats) return [];
    return [
      { name: 'Positive', value: stats.positive, fill: COLORS.positive },
      { name: 'Neutral', value: stats.neutral, fill: COLORS.neutral },
      { name: 'Negative', value: stats.negative, fill: COLORS.negative },
    ].filter(d => d.value > 0);
  }, [stats]);

  // Top Emotions
  const emotionCounts = useMemo(() => {
    const counts = {};
    analyses.forEach(a => (a.emotions || []).forEach(e => { counts[e] = (counts[e] || 0) + 1; }));
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [analyses]);

  // Theme Frequency
  const themeData = useMemo(() => {
    if (!stats) return [];
    return stats.topThemes.slice(0, 8);
  }, [stats]);

  // Period comparison
  const half = Math.floor(trendData.length / 2);
  const firstHalf = trendData.slice(0, half);
  const secondHalf = trendData.slice(half);
  const avg = (arr, key) => arr.length ? Math.round(arr.reduce((s, d) => s + (d[key] || 0), 0) / arr.length) : 0;
  const prevScore = avg(firstHalf, 'score');
  const currScore = avg(secondHalf, 'score');
  const scoreDelta = currScore - prevScore;

  // Pattern insights
  const patterns = [];
  const worstDay = [...trendData].sort((a, b) => b.negative - a.negative)[0];
  if (worstDay?.negative > 1) patterns.push({ icon: '⚠️', text: `Most negative reviews on ${worstDay.date}`, type: 'warning' });
  if (scoreDelta > 5) patterns.push({ icon: '📈', text: `Sentiment improved by ${scoreDelta} points over the period`, type: 'success' });
  if (scoreDelta < -5) patterns.push({ icon: '📉', text: `Sentiment declined by ${Math.abs(scoreDelta)} points — review recent feedback`, type: 'danger' });
  if (stats?.topThemes?.[0]) patterns.push({ icon: '🎯', text: `"${stats.topThemes[0].name}" is your most discussed topic`, type: 'info' });
  if (emotionCounts[0]) patterns.push({ icon: '💭', text: `"${emotionCounts[0].name}" is the most common emotion (${emotionCounts[0].count} reviews)`, type: 'info' });

  if (!reviews.length || !stats) {
    return (
      <div className="page-content">
        <div className="page-header"><h1>Trends</h1></div>
        <EmptyState icon="📈" title="No data yet"
          description="Upload reviews to see sentiment trends over time."
          action={() => navigate('/upload')} actionLabel="Upload reviews →" />
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="page-header">
        <h1>Trends</h1>
        <p>Sentiment patterns, distributions, and performance over time</p>
      </div>

      {/* Period Comparison Stats */}
      <div className="stats-grid" style={{ marginBottom: '24px' }}>
        {[
          { label: 'Current Sentiment Score', value: currScore, prev: prevScore, icon: '📊' },
          { label: 'Positive Reviews', value: `${stats.total > 0 ? Math.round((stats.positive / stats.total) * 100) : 0}%`, icon: '✅' },
          { label: 'Negative Reviews', value: `${stats.total > 0 ? Math.round((stats.negative / stats.total) * 100) : 0}%`, icon: '⚠️' },
          { label: 'Total Reviews Analyzed', value: stats.total, icon: '📝' },
        ].map((s, i) => (
          <div key={i} className="card" style={{ padding: '20px' }}>
            <div style={{ fontSize: '1.3rem', marginBottom: '10px' }}>{s.icon}</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)' }}>{s.value}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>{s.label}</div>
            {s.prev !== undefined && scoreDelta !== 0 && (
              <div style={{ fontSize: '0.75rem', marginTop: '4px',
                color: scoreDelta > 0 ? 'var(--success)' : 'var(--danger)' }}>
                {scoreDelta > 0 ? '↑' : '↓'} {Math.abs(scoreDelta)} vs prev period
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Sentiment Area Chart */}
      {trendData.length > 1 && (
        <div className="card" style={{ padding: '24px', marginBottom: '20px' }}>
          <h3 style={{ marginBottom: '20px', fontSize: '0.95rem' }}>Sentiment Score Over Time</h3>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={trendData}>
              <defs>
                <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={COLORS.indigo} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={COLORS.indigo} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="score" stroke={COLORS.indigo} strokeWidth={2.5}
                fill="url(#scoreGrad)" dot={{ fill: COLORS.indigo, r: 3 }} name="Sentiment Score" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Volume BarChart + Sentiment Pie side by side */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
        {/* Stacked Bar */}
        {trendData.length > 1 && (
          <div className="card" style={{ padding: '24px' }}>
            <h3 style={{ marginBottom: '20px', fontSize: '0.95rem' }}>Review Volume by Sentiment</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Legend iconType="circle" iconSize={8}
                  formatter={val => <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{val}</span>} />
                <Bar dataKey="positive" stackId="a" fill={COLORS.positive} name="Positive" radius={[0, 0, 0, 0]} />
                <Bar dataKey="neutral" stackId="a" fill={COLORS.neutral} name="Neutral" radius={[0, 0, 0, 0]} />
                <Bar dataKey="negative" stackId="a" fill={COLORS.negative} name="Negative" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Sentiment Pie */}
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ marginBottom: '20px', fontSize: '0.95rem' }}>Sentiment Distribution</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={sentimentPie} cx="50%" cy="50%" innerRadius={50} outerRadius={80}
                paddingAngle={3} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                {sentimentPie.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Rating Distribution + Theme Frequency */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ marginBottom: '20px', fontSize: '0.95rem' }}>Star Rating Distribution</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={ratingDistribution}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="rating" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]} name="Reviews">
                {ratingDistribution.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ marginBottom: '20px', fontSize: '0.95rem' }}>Top Themes</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={themeData} layout="vertical" margin={{ left: 10, right: 10 }}>
              <XAxis type="number" hide />
              <YAxis dataKey="name" type="category" width={100} axisLine={false} tickLine={false}
                tick={{ fill: '#FFFFFF', fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} name="Mentions">
                {themeData.map((_, i) => <Cell key={i} fill={i === 0 ? COLORS.cyan : COLORS.indigo} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Emotions Word Cloud (simplified as horizontal bar) */}
      {emotionCounts.length > 0 && (
        <div className="card" style={{ padding: '24px', marginBottom: '20px' }}>
          <h3 style={{ marginBottom: '20px', fontSize: '0.95rem' }}>Emotion Analysis</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
            {emotionCounts.map((e, i) => (
              <div key={e.name} style={{
                padding: '8px 16px', borderRadius: '999px',
                background: `rgba(99,102,241,${0.05 + (i === 0 ? 0.15 : 0.05)})`,
                border: `1px solid rgba(99,102,241,${0.1 + (i === 0 ? 0.2 : 0.05)})`,
                fontSize: `${0.75 + (e.count / emotionCounts[0].count) * 0.5}rem`,
                fontWeight: i === 0 ? 700 : 500,
                color: i < 3 ? 'var(--accent-cyan)' : 'var(--text-secondary)',
              }}>
                {e.name} <span style={{ opacity: 0.5, fontSize: '0.8em' }}>({e.count})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pattern Insights */}
      {patterns.length > 0 && (
        <div>
          <h3 style={{ marginBottom: '14px', fontSize: '0.95rem' }}>AI Pattern Insights</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {patterns.map((p, i) => (
              <div key={i} className={`alert alert-${p.type}`}>
                {p.icon} {p.text}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
