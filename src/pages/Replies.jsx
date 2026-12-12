import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useReviews } from '../context/ReviewContext';
import { businessesAPI, repliesAPI } from '../services/api';
import { EmptyState } from '../components/UI/EmptyState';

const TONES = ['Professional', 'Friendly', 'Apologetic', 'Short'];
const STATUS_LABEL = { draft: 'Draft', approved: 'Approved', sent: 'Sent' };

export default function Replies() {
  const { user } = useAuth();
  const { reviews, analyses } = useReviews();
  const [businessId, setBusinessId] = useState(user?.business_id || null);
  const [saved, setSaved] = useState([]);
  const [tone, setTone] = useState('Professional');
  const [busy, setBusy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (businessId) return;
    businessesAPI.list()
      .then(({ businesses }) => setBusinessId(businesses?.[0]?.id || null))
      .catch(() => setError('Could not load your business.'));
  }, [businessId]);

  const loadSaved = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const { replies } = await repliesAPI.list(businessId);
      setSaved(replies || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load saved replies.');
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => { loadSaved(); }, [loadSaved]);

  const analysisByReview = new Map(analyses.map(a => [a.reviewId, a]));
  const needingReply = reviews.filter(r => {
    const a = analysisByReview.get(r.id);
    return a?.sentimentLabel === 'negative' || (r.starRating != null && r.starRating <= 2);
  });

  const draftsFor = (reviewId) => saved.filter(r => r.review_id === reviewId);

  const draft = async (reviewId) => {
    setBusy(reviewId);
    try {
      const { replies } = await repliesAPI.draft(reviewId, tone);
      setSaved(prev => [...(replies || []), ...prev]);
      toast.success('Drafts ready — pick the one that sounds like you.');
    } catch (err) {
      toast.error(err.message || 'Could not draft a reply.');
    } finally {
      setBusy(null);
    }
  };

  const copyReply = async (reply) => {
    try {
      await navigator.clipboard.writeText(reply.response_text);
      toast.success('Copied. Paste it into Google or Booking.');
    } catch {
      toast.error('Copy failed — select the text and copy manually.');
    }
    try {
      const { reply: updated } = await repliesAPI.update(reply.id, { status: 'sent' });
      setSaved(prev => prev.map(r => (r.id === updated.id ? updated : r)));
    } catch { /* copy already succeeded; status is best-effort */ }
  };

  if (loading) {
    return <div className="page-content"><div className="eyebrow">Replies</div><h1>Replies</h1><p>Loading drafts…</p></div>;
  }

  return (
    <div className="page-content" style={{ maxWidth: '920px' }}>
      <div className="page-header">
        <div>
          <div className="eyebrow">Replies</div>
          <h1>Replies to approve</h1>
          <p>Drafts saved here survive a refresh. Copy the one you like into Google or Booking.</p>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ marginBottom: '16px' }}>
          {error} <button className="btn btn-secondary btn-sm" onClick={loadSaved}>Try again</button>
        </div>
      )}

      <div className="card" style={{ padding: '18px 20px', marginBottom: '16px' }}>
        <label className="form-label">Your voice</label>
        <div className="pill-group">
          {TONES.map(t => (
            <button key={t} type="button" className={`pill ${tone === t ? 'active' : ''}`} onClick={() => setTone(t)}>{t}</button>
          ))}
        </div>
      </div>

      {needingReply.length === 0 ? (
        <EmptyState
          title="Nothing waiting for a reply"
          description={reviews.length ? 'No unhappy reviews need a reply. Nicely done.' : 'Import reviews and drafts for unhappy guests will appear here.'}
        />
      ) : (
        needingReply.map(review => {
          const drafts = draftsFor(review.id);
          const sent = drafts.some(d => d.status === 'sent');
          return (
            <article key={review.id} className="card" style={{ padding: '20px', marginBottom: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                  {review.reviewDate} · {review.source || 'manual'} · {review.starRating ? `${review.starRating}★` : '—'}
                </span>
                {sent && <span className="badge badge-success" style={{ fontSize: '0.6rem' }}>Replied</span>}
              </div>
              <p style={{ fontSize: '0.95rem', color: 'var(--text)', lineHeight: 1.6, marginBottom: '12px' }}>“{review.rawText}”</p>

              {drafts.length === 0 ? (
                <button className="btn btn-primary btn-sm" onClick={() => draft(review.id)} disabled={busy === review.id}>
                  {busy === review.id ? 'Drafting…' : 'Draft replies'}
                </button>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
                  {drafts.map(reply => (
                    <div key={reply.id} style={{ padding: '14px 16px', border: '1px solid var(--border)', borderRadius: '12px', background: 'var(--paper-sunken)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '6px' }}>
                        <span className="badge badge-accent" style={{ fontSize: '0.6rem' }}>{reply.tone}</span>
                        <span className={`badge ${reply.status === 'sent' ? 'badge-success' : 'badge-ghost'}`} style={{ fontSize: '0.6rem' }}>
                          {STATUS_LABEL[reply.status] || reply.status}
                        </span>
                      </div>
                      <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '10px' }}>{reply.response_text}</p>
                      <button className="btn btn-primary btn-sm" onClick={() => copyReply(reply)}>Copy reply</button>
                    </div>
                  ))}
                </div>
              )}
            </article>
          );
        })
      )}
    </div>
  );
}
