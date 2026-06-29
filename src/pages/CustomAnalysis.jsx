import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useReviews } from '../context/ReviewContext';
import { analyzeWithTemplate, hasApiKey } from '../services/geminiService';
import { SentimentBadge } from '../components/UI/SentimentBadge';
import { EmptyState } from '../components/UI/EmptyState';
import toast from 'react-hot-toast';

const PRESET_TEMPLATES = [
  {
    id: 'delivery-speed',
    name: 'Delivery Speed Analysis',
    template: 'Focus on delivery speed and timeliness. Identify complaints about waiting, late deliveries, or slow service. Rate how well the business handles time-sensitive requests.',
    category: 'Operations',
  },
  {
    id: 'product-quality',
    name: 'Product Quality Assessment',
    template: 'Analyze mentions of product quality, freshness, durability, and value for money. Identify specific quality issues and praise points.',
    category: 'Product',
  },
  {
    id: 'staff-behavior',
    name: 'Staff & Service Quality',
    template: 'Focus on staff behavior, friendliness, professionalism, and competence. Identify both positive and negative staff interactions.',
    category: 'People',
  },
  {
    id: 'cleanliness',
    name: 'Cleanliness & Hygiene',
    template: 'Analyze mentions of cleanliness, hygiene, sanitation, and maintenance. Flag any health or safety concerns.',
    category: 'Operations',
  },
  {
    id: 'value-for-money',
    name: 'Value for Money',
    template: 'Assess whether customers feel they received good value. Identify pricing complaints, perceived bargains, and value-related sentiments.',
    category: 'Pricing',
  },
  {
    id: 'competitive-edge',
    name: 'Competitive Comparison',
    template: 'Identify any mentions of competitors or comparisons. Note what customers say this business does better or worse than alternatives.',
    category: 'Strategy',
  },
];

const TEMPLATES_KEY = 'reviewiq_custom_templates';

const loadCustomTemplates = () => {
  try { return JSON.parse(localStorage.getItem(TEMPLATES_KEY)) || []; }
  catch { return []; }
};

export default function CustomAnalysis() {
  const { user } = useAuth();
  const { reviews, analyses } = useReviews();
  const navigate = useNavigate();

  const [customTemplates, setCustomTemplates] = useState(loadCustomTemplates);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [selectedReviewId, setSelectedReviewId] = useState(null);
  const [customPrompt, setCustomPrompt] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTemplate, setNewTemplate] = useState({ name: '', template: '', category: 'Custom' });

  const allTemplates = useMemo(() => [...PRESET_TEMPLATES, ...customTemplates], [customTemplates]);
  const analyzedReviews = useMemo(() =>
    reviews.filter(r => analyses.find(a => a.reviewId === r.id)),
    [reviews, analyses]
  );
  const selectedReview = analyzedReviews.find(r => r.id === selectedReviewId);

  const handleAnalyze = async () => {
    const template = customPrompt || selectedTemplate?.template;
    if (!template) { toast.error('Select a template or write a custom prompt.'); return; }
    if (!selectedReviewId) { toast.error('Select a review to analyze.'); return; }
    if (!hasApiKey()) { toast.error('API key required. Set it in Settings.'); navigate('/settings'); return; }

    setLoading(true);
    try {
      const result = await analyzeWithTemplate(
        selectedReview.rawText,
        template,
        user?.industry || 'General'
      );
      setResults(prev => [{
        ...result,
        reviewId: selectedReviewId,
        reviewText: selectedReview.rawText,
        template: selectedTemplate?.name || 'Custom Prompt',
        timestamp: Date.now(),
      }, ...prev]);
      toast.success('Analysis complete!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const saveCustomTemplate = () => {
    if (!newTemplate.name || !newTemplate.template) { toast.error('Name and template are required.'); return; }
    const updated = [...customTemplates, { ...newTemplate, id: `custom-${Date.now()}` }];
    setCustomTemplates(updated);
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(updated));
    setNewTemplate({ name: '', template: '', category: 'Custom' });
    setShowNewForm(false);
    toast.success('Template saved!');
  };

  const deleteCustomTemplate = (id) => {
    const updated = customTemplates.filter(t => t.id !== id);
    setCustomTemplates(updated);
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(updated));
    toast.success('Template deleted.');
  };

  if (!reviews.length) {
    return (
      <div className="page-content">
        <div className="page-header"><h1>Custom Analysis</h1></div>
        <EmptyState icon="🔬" title="No reviews yet"
          description="Upload reviews first to use custom analysis templates."
          action={() => navigate('/upload')} actionLabel="Upload reviews" />
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="page-header">
        <h1>Custom Analysis Templates</h1>
        <p>Define domain-specific analysis prompts and apply them to individual reviews</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: '20px', alignItems: 'start' }}>
        {/* Left Panel: Templates + Review Selection */}
        <div>
          {/* Template Library */}
          <div className="card" style={{ padding: '20px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>ANALYSIS TEMPLATES</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowNewForm(!showNewForm)}>
                {showNewForm ? 'Cancel' : '+ New'}
              </button>
            </div>

            {showNewForm && (
              <div style={{ padding: '14px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', marginBottom: '14px', border: '1px solid var(--border-glow)' }}>
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <input className="form-input" placeholder="Template name" value={newTemplate.name}
                    onChange={e => setNewTemplate({ ...newTemplate, name: e.target.value })} />
                </div>
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <textarea className="form-textarea" placeholder="Analysis prompt..." value={newTemplate.template}
                    onChange={e => setNewTemplate({ ...newTemplate, template: e.target.value })}
                    style={{ minHeight: '80px', fontSize: '0.8rem' }} />
                </div>
                <button className="btn btn-primary btn-sm" style={{ width: '100%' }} onClick={saveCustomTemplate}>Save Template</button>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '400px', overflowY: 'auto' }}>
              {allTemplates.map(t => {
                const isSelected = selectedTemplate?.id === t.id;
                const isCustom = t.id.startsWith('custom-');
                return (
                  <div key={t.id}
                    onClick={() => { setSelectedTemplate(t); setCustomPrompt(''); }}
                    style={{
                      padding: '10px 12px', borderRadius: 'var(--radius-sm)',
                      cursor: 'pointer', border: '1px solid',
                      borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                      background: isSelected ? 'rgba(99,102,241,0.08)' : 'transparent',
                      transition: 'all var(--transition-fast)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: isSelected ? 600 : 400, color: 'var(--text-primary)' }}>
                        {t.name}
                      </span>
                      {isCustom && (
                        <button className="btn btn-ghost" style={{ padding: '2px 6px', fontSize: '0.7rem' }}
                          onClick={(e) => { e.stopPropagation(); deleteCustomTemplate(t.id); }}>✕</button>
                      )}
                    </div>
                    <span className="badge badge-ghost" style={{ fontSize: '0.6rem', marginTop: '4px' }}>{t.category}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Review Selection */}
          <div className="card" style={{ padding: '20px' }}>
            <h3 style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '14px' }}>SELECT REVIEW</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '250px', overflowY: 'auto' }}>
              {[...analyzedReviews].reverse().slice(0, 20).map(review => {
                const analysis = analyses.find(a => a.reviewId === review.id);
                const isSelected = review.id === selectedReviewId;
                return (
                  <div key={review.id}
                    onClick={() => setSelectedReviewId(review.id)}
                    style={{
                      padding: '8px 10px', borderRadius: 'var(--radius-sm)',
                      cursor: 'pointer', border: '1px solid',
                      borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                      background: isSelected ? 'rgba(99,102,241,0.08)' : 'transparent',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                      {analysis && <SentimentBadge label={analysis.sentimentLabel} size="xs" />}
                      <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>{review.platformLabel}</span>
                    </div>
                    <p style={{
                      fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.3,
                      overflow: 'hidden', display: '-webkit-box',
                      WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                    }}>{review.rawText}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Panel: Custom Prompt + Results */}
        <div>
          <div className="card" style={{ padding: '24px', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '14px' }}>ANALYSIS PROMPT</h3>

            {selectedTemplate && (
              <div style={{ padding: '10px', background: 'rgba(99,102,241,0.05)', borderRadius: 'var(--radius-sm)', marginBottom: '12px', border: '1px solid rgba(99,102,241,0.15)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--accent-indigo)', marginBottom: '4px' }}>USING: {selectedTemplate.name}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{selectedTemplate.template}</div>
              </div>
            )}

            <div className="form-group" style={{ marginBottom: '14px' }}>
              <textarea
                className="form-textarea"
                value={customPrompt}
                onChange={e => { setCustomPrompt(e.target.value); setSelectedTemplate(null); }}
                placeholder="Or write your own custom analysis prompt... (overrides selected template)"
                style={{ minHeight: '100px', fontSize: '0.85rem' }}
              />
            </div>

            <button
              className="btn btn-primary"
              onClick={handleAnalyze}
              disabled={loading || !selectedReviewId || (!selectedTemplate && !customPrompt)}
              style={{ width: '100%' }}
            >
              {loading ? (
                <><span className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }} /> Analyzing...</>
              ) : 'Run Custom Analysis'}
            </button>
          </div>

          {/* Results */}
          {results.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {results.map((r, i) => (
                <div key={i} className="card" style={{ padding: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span className="badge badge-accent" style={{ fontSize: '0.65rem' }}>{r.template}</span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      {new Date(r.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '10px', fontStyle: 'italic' }}>
                    "{r.reviewText?.substring(0, 100)}..."
                  </p>
                  <div style={{ padding: '12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-dim)' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', marginBottom: '6px' }}>SCORE: {r.score}/100</div>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-primary)', marginBottom: '8px' }}>{r.summary}</p>
                    {r.findings?.length > 0 && (
                      <div style={{ marginBottom: '8px' }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '4px' }}>FINDINGS:</div>
                        {r.findings.map((f, j) => (
                          <div key={j} style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', paddingLeft: '8px', borderLeft: '2px solid var(--border)' }}>
                            {f}
                          </div>
                        ))}
                      </div>
                    )}
                    {r.recommendations?.length > 0 && (
                      <div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '4px' }}>RECOMMENDATIONS:</div>
                        {r.recommendations.map((rec, j) => (
                          <div key={j} style={{ fontSize: '0.8rem', color: 'var(--success)', paddingLeft: '8px' }}>
                            {rec}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
