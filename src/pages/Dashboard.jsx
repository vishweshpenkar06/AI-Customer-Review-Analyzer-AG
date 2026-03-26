import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useReviews } from '../context/ReviewContext';
import { StatCard } from '../components/UI/StatCard';
import { SentimentBadge } from '../components/UI/SentimentBadge';
import { ProgressRing } from '../components/UI/ProgressRing';
import { EmptyState } from '../components/UI/EmptyState';
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip,
  LineChart, Line, CartesianGrid, ResponsiveContainer, Legend,
} from 'recharts';

const COLORS = { positive: '#10B981', neutral: '#F59E0B', negative: '#F43F5E' };

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: 'var(--bg-elevated)', border: '1px solid var(--border)',
      borderRadius: '8px', padding: '10px 14px', fontSize: '0.8rem',
    }}>
      {label && <div style={{ marginBottom: '4px', color: 'var(--text-muted)' }}>{label}</div>}
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color || 'var(--text-primary)' }}>
          {p.name}: <strong>{p.value}</strong>
        </div>
      ))}
    </div>
  );
};

export default function Dashboard() {
  const { user } = useAuth();
  const { reviews, analyses, getStats, getTrendData } = useReviews();
  const navigate = useNavigate();

  const stats   = getStats();
  const trendData = getTrendData();

  if (!reviews.length || !stats) {
    return (
      <div className="page-content">
        <div className="page-header">
          <h1>Dashboard</h1>
          <p>Your review intelligence hub</p>
        </div>
        <EmptyState
          icon="📊"
          title="No reviews yet"
          description="Upload your first batch of reviews to see AI-powered insights, sentiment trends, and more."
          action={() => navigate('/upload')}
          actionLabel="Upload reviews →"
        />
      </div>
    );
  }

  const pieData = [
    { name: 'Positive', value: stats.positive, color: COLORS.positive },
    { name: 'Neutral',  value: stats.neutral,  color: COLORS.neutral  },
    { name: 'Negative', value: stats.negative, color: COLORS.negative },
  ].filter(d => d.value > 0);

  const trendWithData = trendData.filter(d => d.total > 0).slice(-14);
  const recentReviews = [...reviews].reverse().slice(0, 5);
  const negativeAlert = stats.total >= 5 && (stats.negative / stats.total) >= 0.4;

  return (
    <div className="page-content">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1>Dashboard</h1>
          <p>Hello, <strong style={{ color: 'var(--accent-light)' }}>{user?.businessName}</strong> 👋 Here's how your reviews look.</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => navigate('/upload')}>+ Add Reviews</button>
      </div>

      {/* Alert */}
      {negativeAlert && (
        <div className="alert alert-danger" style={{ marginBottom: '20px' }}>
          🚨 <strong>Alert:</strong> {Math.round((stats.negative / stats.total) * 100)}% of your reviews are negative. Consider generating AI responses to address complaints.
        </div>
      )}

      {/* Top Row: Score + Stats */}
      <div style={{ display: 'flex', gap: '20px', marginBottom: '24px', flexWrap: 'wrap' }}>
        {/* Sentiment Score Ring */}
        <div className="card" style={{ padding: '28px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', minWidth: '200px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>SENTIMENT SCORE</div>
          <ProgressRing score={stats.avgScore} size={150}/>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {stats.avgScore >= 70 ? '😊 Performing well!' : stats.avgScore >= 40 ? '😐 Room to improve' : '😟 Needs attention'}
            </div>
          </div>
        </div>

        {/* Stats */}
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '16px', minWidth: '300px' }}>
          <StatCard icon="📝" label="Total Reviews" value={stats.total} accent />
          <StatCard icon="⭐" label="Avg. Star Rating"
            value={stats.avgRating ? stats.avgRating.toFixed(1) + ' ★' : 'N/A'} />
          <StatCard icon="🎯" label="Most Mentioned"
            value={stats.topThemes[0]?.name || '—'}
            trendLabel={stats.topThemes[0] ? `${stats.topThemes[0].count} mentions` : ''} />
          <StatCard icon="💬" label="Positive Reviews"
            value={`${Math.round((stats.positive / stats.total) * 100)}%`}
            trendLabel={`${stats.positive} of ${stats.total}`} />
        </div>
      </div>

      {/* Charts Row */}
      <div className="charts-grid" style={{ marginBottom: '24px' }}>
        {/* Sentiment Pie */}
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ marginBottom: '20px', fontSize: '0.95rem' }}>Sentiment Breakdown</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={90}
                paddingAngle={3} dataKey="value">
                {pieData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} stroke="transparent"/>
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip/>}/>
              <Legend iconType="circle" iconSize={10}
                formatter={(val, entry) => (
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                    {val} ({entry.payload.value})
                  </span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Top Themes */}
        <div className="card" style={{ padding: '24px' }}>
          <h3 style={{ marginBottom: '20px', fontSize: '0.95rem' }}>Top Themes</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={stats.topThemes} layout="vertical" margin={{ left: 0, right: 16 }}>
              <XAxis type="number" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false}/>
              <YAxis type="category" dataKey="name" width={100} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false}/>
              <Tooltip content={<CustomTooltip/>}/>
              <Bar dataKey="count" fill="url(#barGrad)" radius={[0, 4, 4, 0]}/>
              <defs>
                <linearGradient id="barGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#6366F1"/>
                  <stop offset="100%" stopColor="#8B5CF6"/>
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Trend Chart */}
      {trendWithData.length > 1 && (
        <div className="card" style={{ padding: '24px', marginBottom: '24px' }}>
          <h3 style={{ marginBottom: '20px', fontSize: '0.95rem' }}>Sentiment Trend</h3>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={trendWithData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
              <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false}/>
              <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false}/>
              <Tooltip content={<CustomTooltip/>}/>
              <Line type="monotone" dataKey="score" stroke="#6366F1" strokeWidth={2.5} dot={{ fill: '#6366F1', r: 4 }} name="Score"/>
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Recent Reviews */}
      <div className="card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ fontSize: '0.95rem', margin: 0 }}>Recent Reviews</h3>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/reviews')}>View all →</button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {recentReviews.map(review => {
            const analysis = analyses.find(a => a.reviewId === review.id);
            return (
              <div key={review.id} style={{
                padding: '12px 16px',
                background: 'var(--bg-elevated)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                display: 'flex', gap: '12px', alignItems: 'flex-start',
              }}>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5,
                    overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                    {review.rawText}
                  </p>
                  <div style={{ marginTop: '6px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="badge badge-info" style={{ fontSize: '0.65rem' }}>{review.platformLabel}</span>
                    {analysis && <SentimentBadge label={analysis.sentimentLabel} size="xs"/>}
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{review.reviewDate}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
