import { useNavigate } from 'react-router-dom';
import { useReviews } from '../context/ReviewContext';
import { EmptyState } from '../components/UI/EmptyState';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
  CartesianGrid, ResponsiveContainer, Legend,
} from 'recharts';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', padding: '10px 14px', fontSize: '0.8rem' }}>
      {label && <div style={{ marginBottom: '4px', color: 'var(--text-muted)' }}>{label}</div>}
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color }}>
          {p.name}: <strong>{p.value}</strong>
        </div>
      ))}
    </div>
  );
};

export default function Trends() {
  const { reviews, analyses, getStats, getTrendData } = useReviews();
  const navigate = useNavigate();

  if (!reviews.length) {
    return (
      <div className="page-content">
        <div className="page-header"><h1>Trends</h1></div>
        <EmptyState icon="📈" title="No data yet"
          description="Upload reviews to see sentiment trends over time."
          action={() => navigate('/upload')} actionLabel="Upload reviews →"/>
      </div>
    );
  }

  const stats = getStats();
  const trendData = getTrendData().filter(d => d.total > 0);

  // Period comparison (first half vs second half of available data)
  const half = Math.floor(trendData.length / 2);
  const firstHalf  = trendData.slice(0, half);
  const secondHalf = trendData.slice(half);
  const avg = (arr, key) => arr.length ? Math.round(arr.reduce((s, d) => s + (d[key] || 0), 0) / arr.length) : 0;
  const prevScore = avg(firstHalf,  'score');
  const currScore = avg(secondHalf, 'score');
  const scoreDelta = currScore - prevScore;

  // Pattern insights
  const patterns = [];
  const worstDay = [...trendData].sort((a,b) => b.negative - a.negative)[0];
  if (worstDay?.negative > 1) patterns.push({ icon: '⚠️', text: `Most negative reviews on ${worstDay.date}`, type: 'warning' });
  if (scoreDelta > 5) patterns.push({ icon: '📈', text: `Sentiment improved by ${scoreDelta} points over the period`, type: 'success' });
  if (scoreDelta < -5) patterns.push({ icon: '📉', text: `Sentiment declined by ${Math.abs(scoreDelta)} points — review recent feedback`, type: 'danger' });
  if (stats?.topThemes?.[0]) patterns.push({ icon: '🎯', text: `"${stats.topThemes[0].name}" is your most discussed topic`, type: 'info' });

  return (
    <div className="page-content">
      <div className="page-header">
        <h1>Trends</h1>
        <p>Sentiment patterns and performance over time</p>
      </div>

      {/* Period Comparison */}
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
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={trendData}>
              <defs>
                <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#6366F1" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#6366F1" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
              <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false}/>
              <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false}/>
              <Tooltip content={<CustomTooltip/>}/>
              <Area type="monotone" dataKey="score" stroke="#6366F1" strokeWidth={2.5}
                fill="url(#scoreGrad)" dot={{ fill: '#6366F1', r: 3 }} name="Sentiment Score"/>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Volume BarChart */}
      {trendData.length > 1 && (
        <div className="card" style={{ padding: '24px', marginBottom: '20px' }}>
          <h3 style={{ marginBottom: '20px', fontSize: '0.95rem' }}>Review Volume by Sentiment</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
              <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false}/>
              <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false}/>
              <Tooltip content={<CustomTooltip/>}/>
              <Legend iconType="circle" iconSize={8}
                formatter={val => <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{val}</span>}/>
              <Bar dataKey="positive" stackId="a" fill="#10B981" name="Positive" radius={[0,0,0,0]}/>
              <Bar dataKey="neutral"  stackId="a" fill="#F59E0B" name="Neutral"  radius={[0,0,0,0]}/>
              <Bar dataKey="negative" stackId="a" fill="#F43F5E" name="Negative" radius={[4,4,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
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
