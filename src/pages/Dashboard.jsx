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
      background: 'rgba(10,12,22,0.8)', backdropFilter: 'blur(16px)',
      border: '1px solid var(--border-light)', borderRadius: '12px',
      padding: '12px 16px', fontSize: '0.85rem', boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
      color: 'white'
    }}>
      <div style={{ marginBottom: '6px', color: 'var(--accent-cyan)', fontWeight: 600 }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color || 'var(--text-secondary)' }}>
          {p.name}: <strong style={{color: 'white'}}>{p.value}</strong>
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
    // Agent 2: Auto-generate recon briefing if missing and data exists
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
          icon="✨"
          title="System Offline: Awaiting Data"
          description="The AI is waiting for your customer review data to begin its analysis and establish your Command Center."
          action={() => navigate('/upload')}
          actionLabel="Initialize Agent →"
        />
      </div>
    );
  }

  // Bento Box Layout configurations
  return (
    <div className="page-container" style={{ padding: '0 60px 60px 60px' }}>
      
      {/* Dynamic Bento Grid */}
      <div className="bento-grid">
        
        {/* Module 1: Executive Recon (Large Top Left) */}
        <div className="glass-panel hoverable stagger-1" style={{ gridColumn: 'span 8', padding: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h2 style={{ fontSize: '1rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '2px' }}>
              <span style={{ color: 'var(--accent-cyan)', marginRight: '8px' }}>●</span>
              Executive Recon
            </h2>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.05)', padding: '4px 12px', borderRadius: '4px' }}>
              AGENT V3.0 ONLINE
            </div>
          </div>
          
          {loadingBrief ? (
            <div className="animate-pulse-glow" style={{ padding: '24px', background: 'rgba(99,102,241,0.05)', borderRadius: '12px', border: '1px solid var(--border-glow)' }}>
              <p style={{ color: 'var(--accent-indigo)' }}>Synthesizing enterprise data stream...</p>
            </div>
          ) : (
            <div>
              <p style={{ fontSize: '1.4rem', fontWeight: 300, lineHeight: 1.5, color: '#fff' }}>
                {executiveBriefing || "API Key required for Executive Briefing generation."}
              </p>
              {stats.highRiskCount > 0 && (
                <div style={{ marginTop: '20px', display: 'flex', gap: '12px' }}>
                  <button className="btn btn-ai" onClick={() => navigate('/respond')}>
                    Review {stats.highRiskCount} High-Risk Responses
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Module 2: Predictive Risk Radar (Top Right) */}
        <div className="glass-panel hoverable stagger-2" style={{ gridColumn: 'span 4', padding: '32px', display: 'flex', flexDirection: 'column' }}>
          <h2 style={{ fontSize: '1rem', color: 'var(--danger)', textTransform: 'uppercase', letterSpacing: '2px', marginBottom: 'auto' }}>
            ▧ Churn Radar
          </h2>
          <div style={{ textAlign: 'center', margin: '24px 0' }}>
            <div style={{ fontSize: '4rem', fontWeight: 900, lineHeight: 1, color: stats.highRiskCount > 0 ? 'var(--danger)' : 'var(--success)', textShadow: stats.highRiskCount > 0 ? '0 0 40px rgba(244,63,94,0.4)' : '0 0 40px rgba(16,185,129,0.4)' }}>
              {stats.highRiskCount}
            </div>
            <div style={{ color: 'var(--text-secondary)', marginTop: '8px', fontSize: '0.9rem' }}>
              Critical Profiles Detected
            </div>
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center', background: 'rgba(0,0,0,0.3)', padding: '12px', borderRadius: '8px' }}>
            {stats.highRiskCount > 0 
              ? "Immediate intervention recommended to prevent revenue loss."
              : "No high-velocity negative profiles detected in the current cohort."}
          </div>
        </div>

        {/* Module 3: Key Metrics (Middle Row Span) */}
        <div className="glass-panel hoverable stagger-3" style={{ gridColumn: 'span 12', padding: '24px', display: 'flex', justifyContent: 'space-around', alignItems: 'center' }}>
          {[
            { label: 'Global Sentiment', val: `${stats.avgScore}/100`, color: 'var(--accent-cyan)' },
            { label: 'Volume Processed', val: stats.total, color: 'var(--text-primary)' },
            { label: 'Positive Ratio', val: `${Math.round((stats.positive/stats.total)*100)}%`, color: 'var(--success)' },
            { label: 'Avg Rating', val: stats.avgRating ? `${stats.avgRating.toFixed(1)} ★` : '—', color: 'var(--warning)' },
          ].map((m, i) => (
             <div key={i} style={{ textAlign: 'center' }}>
               <div style={{ fontSize: '2.5rem', fontWeight: 900, color: m.color, letterSpacing: '-0.02em', textShadow: `0 0 20px ${m.color}40` }}>{m.val}</div>
               <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px' }}>{m.label}</div>
             </div>
          ))}
        </div>

        {/* Module 4: Sentiment Heatmap Velocity */}
        <div className="glass-panel hoverable stagger-4" style={{ gridColumn: 'span 8', padding: '32px' }}>
          <h2 style={{ fontSize: '1rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '24px' }}>
            <span style={{ color: 'var(--accent-purple)', marginRight: '8px' }}>∿</span>
            Sentiment Velocity (Area)
          </h2>
          <div style={{ height: '240px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={heatmapData}>
                <defs>
                  <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12}} dy={10}/>
                <YAxis domain={[0,100]} axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12}} dx={-10}/>
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="avgScore" stroke="#8B5CF6" strokeWidth={3} fillOpacity={1} fill="url(#colorScore)" activeDot={{ r: 6, fill: '#00F0FF', stroke: '#00F0FF', strokeWidth: 2, filter: 'drop-shadow(0 0 8px rgba(0,240,255,0.8))' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Module 5: Top extracted Themes */}
        <div className="glass-panel hoverable stagger-4" style={{ gridColumn: 'span 4', padding: '32px' }}>
           <h2 style={{ fontSize: '1rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '24px' }}>
            Entity Extraction
          </h2>
          <div style={{ height: '240px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.topThemes.slice(0,5)} layout="vertical" margin={{ left: 0, right: 0, top: 0, bottom: 0 }}>
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" width={90} axisLine={false} tickLine={false} tick={{fill: '#FFFFFF', fontSize: 12}} />
                <Tooltip cursor={{fill: 'rgba(255,255,255,0.05)'}} content={<CustomTooltip/>} />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {stats.topThemes.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={index === 0 ? 'var(--accent-cyan)' : 'var(--accent-indigo)'} />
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
