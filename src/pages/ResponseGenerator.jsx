import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useReviews } from '../context/ReviewContext';
import { generateResponse, hasApiKey } from '../services/geminiService';
import { SentimentBadge } from '../components/UI/SentimentBadge';
import { EmptyState } from '../components/UI/EmptyState';
import toast from 'react-hot-toast';

const TONES = ['Professional', 'Friendly', 'Apologetic', 'Grateful'];

export default function ResponseGenerator() {
  const { user } = useAuth();
  const { reviews, analyses, responses: savedResponses, addResponse } = useReviews();
  const navigate = useNavigate();
  const location = useLocation();

  const [selectedId, setSelectedId] = useState(location.state?.reviewId || null);
  const [tone, setTone] = useState('Professional');
  const [response, setResponse] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const analyzedReviews = reviews.filter(r => analyses.find(a => a.reviewId === r.id));
  const selectedReview  = analyzedReviews.find(r => r.id === selectedId);
  const selectedAnalysis = analyses.find(a => a.reviewId === selectedId);
  const previousResponses = savedResponses.filter(r => r.reviewId === selectedId);

  useEffect(() => {
    if (!selectedId && analyzedReviews.length) setSelectedId(analyzedReviews[analyzedReviews.length - 1].id);
  }, [analyzedReviews.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setResponse(''); setCopied(false); }, [selectedId, tone]);

  const handleGenerate = async () => {
    if (!selectedReview) return;
    if (!hasApiKey()) {
      toast.error('Please add your Gemini API key in Settings.');
      navigate('/settings');
      return;
    }
    setLoading(true);
    try {
      const text = await generateResponse(
        selectedReview.rawText, tone,
        user?.businessName || 'Our Business',
        user?.industry || 'General'
      );
      setResponse(text);
      addResponse({ reviewId: selectedId, responseText: text, toneUsed: tone });
    } catch (err) {
      toast.error(`Failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(response);
    setCopied(true);
    toast.success('Response copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  if (!reviews.length) {
    return (
      <div className="page-content">
        <div className="page-header"><h1>AI Response Generator</h1></div>
        <EmptyState icon="💬" title="No reviews yet"
          description="Upload reviews first to generate AI-powered responses."
          action={() => navigate('/upload')} actionLabel="Upload reviews →"/>
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="page-header">
        <h1>AI Response Generator</h1>
        <p>Generate professional, tone-matched responses to any review.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: '20px', alignItems: 'start' }}>
        {/* Left: Review Selection */}
        <div>
          <div className="card" style={{ padding: '20px', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '0.9rem', marginBottom: '14px', color: 'var(--text-muted)' }}>SELECT REVIEW</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '320px', overflowY: 'auto' }}>
              {[...analyzedReviews].reverse().map(review => {
                const analysis = analyses.find(a => a.reviewId === review.id);
                const isSelected = review.id === selectedId;
                return (
                  <div key={review.id}
                    onClick={() => setSelectedId(review.id)}
                    style={{
                      padding: '10px 12px', borderRadius: 'var(--radius-sm)',
                      cursor: 'pointer', border: '1px solid',
                      borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                      background: isSelected ? 'rgba(99,102,241,0.08)' : 'var(--bg-elevated)',
                      transition: 'all var(--transition)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      {analysis && <SentimentBadge label={analysis.sentimentLabel} size="xs"/>}
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{review.platformLabel}</span>
                    </div>
                    <p style={{
                      fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.4,
                      overflow: 'hidden', display: '-webkit-box',
                      WebkitLineClamp: 2, WebkitBoxOrient: 'vertical'
                    }}>{review.rawText}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {selectedReview && (
            <div className="card" style={{ padding: '20px' }}>
              <h3 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '10px' }}>FULL REVIEW</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {selectedReview.rawText}
              </p>
              {selectedAnalysis && (
                <div style={{ marginTop: '12px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <SentimentBadge label={selectedAnalysis.sentimentLabel}/>
                  {selectedAnalysis.themes?.slice(0,3).map(t => (
                    <span key={t} className="badge badge-accent" style={{ fontSize: '0.7rem' }}>{t}</span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Response Panel */}
        <div>
          <div className="card" style={{ padding: '24px' }}>
            {/* Tone Selector */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px', display: 'block' }}>
                RESPONSE TONE
              </label>
              <div className="pill-group">
                {TONES.map(t => (
                  <button key={t} id={`tone-${t.toLowerCase()}`}
                    className={`pill ${tone === t ? 'active' : ''}`}
                    onClick={() => setTone(t)}>{t}</button>
                ))}
              </div>
            </div>

            {/* Generate Button */}
            <button
              id="generate-response-btn"
              className="btn btn-primary"
              onClick={handleGenerate}
              disabled={loading || !selectedReview}
              style={{ width: '100%', marginBottom: '16px' }}
            >
              {loading ? (
                <><span className="spinner" style={{width:'16px',height:'16px',borderWidth:'2px'}}/> Generating…</>
              ) : (
                `✨ Generate ${tone} Response`
              )}
            </button>

            {/* Response Output */}
            {response ? (
              <>
                <textarea
                  className="form-textarea"
                  value={response}
                  onChange={e => setResponse(e.target.value)}
                  style={{ minHeight: '160px', fontSize: '0.875rem', lineHeight: 1.7, marginBottom: '12px' }}
                />
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button className="btn btn-primary btn-sm" onClick={handleCopy} style={{ flex: 1 }}>
                    {copied ? '✓ Copied!' : '📋 Copy to clipboard'}
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={handleGenerate} disabled={loading}>
                    🔄 Regenerate
                  </button>
                </div>
              </>
            ) : (
              <div style={{
                minHeight: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: '2px dashed var(--border)', borderRadius: 'var(--radius-sm)',
                color: 'var(--text-muted)', fontSize: '0.875rem',
              }}>
                {selectedReview ? 'Click generate to create your AI response ✨' : 'Select a review on the left to get started'}
              </div>
            )}
          </div>

          {/* Response History */}
          {previousResponses.length > 0 && (
            <div className="card" style={{ padding: '20px', marginTop: '16px' }}>
              <h3 style={{ fontSize: '0.9rem', marginBottom: '14px' }}>Response History</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {previousResponses.slice(0,5).map(r => (
                  <div key={r.id} style={{
                    padding: '12px', background: 'var(--bg-elevated)',
                    borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span className="badge badge-accent" style={{ fontSize: '0.65rem' }}>{r.toneUsed}</span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        {new Date(r.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      {r.responseText}
                    </p>
                    <button className="btn btn-ghost btn-sm" style={{ marginTop: '6px', fontSize: '0.75rem' }}
                      onClick={() => { navigator.clipboard.writeText(r.responseText); toast.success('Copied!'); }}>
                      📋 Copy
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
