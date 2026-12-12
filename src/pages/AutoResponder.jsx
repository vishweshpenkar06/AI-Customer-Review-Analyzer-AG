import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useReviews } from '../context/ReviewContext';
import { generateResponseDraft, hasApiKey } from '../services/geminiService';
import toast from 'react-hot-toast';

export default function AutoResponder() {
  const { user } = useAuth();
  const { reviews, draftQueue, addToDraftQueue, resolveDraft, responses, addResponse } = useReviews();
  const [draftingBackground, setDraftingBackground] = useState(false);
  const [isAnimating, setIsAnimating] = useState(null);
  // A failed AI call must not retry the same review forever on every render.
  const attemptedDrafts = useRef(new Set());

  // Background agent that looks for reviews without responses/drafts and drafts them
  useEffect(() => {
    if (!hasApiKey() || draftingBackground || reviews.length === 0) return;

    // Approving used to remove the draft without recording a response, so the same
    // review was immediately re-drafted and the queue never emptied.
    const pendingReview = reviews.find(r =>
      r.starRating && r.starRating <= 3 &&
      !draftQueue.some(d => d.reviewId === r.id) &&
      !responses.some(resp => resp.reviewId === r.id)
    );
    
    if (pendingReview) {
      if (attemptedDrafts.current.has(pendingReview.id)) return;
      attemptedDrafts.current.add(pendingReview.id);
      setDraftingBackground(true); // eslint-disable-line react-hooks/set-state-in-effect
      generateResponseDraft(pendingReview.rawText, 'Apologetic', user?.businessName || 'Business', user?.industry || 'General')
        .then(draftText => {
          addToDraftQueue({
            reviewId: pendingReview.id,
            draftText,
            tone: 'Apologetic',
            reviewRef: pendingReview,
          });
        })
        .catch(console.error)
        .finally(() => setDraftingBackground(false));
    }
  }, [reviews, draftQueue, responses, draftingBackground]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAction = (draftId, action) => {
    setIsAnimating(draftId);
    setTimeout(() => {
      if (action === 'approve') {
        const draft = draftQueue.find(d => d.id === draftId);
        if (draft) {
          addResponse({
            reviewId: draft.reviewId,
            responseText: draft.draftText,
            toneUsed: draft.tone || 'Apologetic',
          });
        }
      } else {
        // "Reject (Re-draft)" explicitly allows another attempt for this review.
        const draft = draftQueue.find(d => d.id === draftId);
        if (draft) attemptedDrafts.current.delete(draft.reviewId);
      }
      resolveDraft(draftId, action);
      setIsAnimating(null);
      if (action === 'approve') toast.success('Response approved & sent to customer (simulated).');
    }, 400);
  };

  return (
    <div className="page-container" style={{ padding: '0 60px 60px', height: '100%' }}>
      
      <div className="stagger-1" style={{ marginBottom: '32px' }}>
        <h2 style={{ fontSize: '1.2rem', color: 'var(--terracotta)', letterSpacing: '2px', textTransform: 'uppercase' }}>
          Replies to approve
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          Drafts are waiting for unhappy reviews. Approve the ones that sound like you.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '50vh' }}>
        {draftQueue.length === 0 ? (
           <div className="glass-panel stagger-2" style={{ padding: '60px', textAlign: 'center', width: '100%', maxWidth: '500px' }}>
             <div style={{ fontSize: '3rem', marginBottom: '20px', color: 'var(--success)' }}>✓</div>
             <h3 style={{ fontSize: '1.2rem', marginBottom: '8px' }}>Queue Empty</h3>
             <p style={{ color: 'var(--text-secondary)' }}>All critical reviews have been addressed.</p>
             {draftingBackground && <div style={{ marginTop: '20px', color: 'var(--brand)', fontSize: '0.8rem' }}><span className="spinner" style={{width:'12px', height:'12px', borderWidth:'2px'}}/> <i>Agent drafting next response...</i></div>}
           </div>
        ) : (
          <div style={{ position: 'relative', width: '100%', maxWidth: '600px', height: '400px' }}>
            {/* Render the stack of cards */}
            {draftQueue.map((draft, idx) => {
              const isTop = idx === 0;
              const isLeaving = isAnimating === draft.id;
              
              if (idx > 2) return null; // Only show top 3
              
              return (
                <div key={draft.id} className="glass-panel stagger-2" style={{
                  position: 'absolute', top: 0, left: 0, width: '100%',
                  padding: '32px',
                  background: isTop ? 'var(--paper-raised)' : 'var(--paper-sunken)',
                  transform: isLeaving ? 'translateY(-100px) scale(0.9) opacity(0)' : `translateY(${idx * 20}px) scale(${1 - idx * 0.05})`,
                  zIndex: 10 - idx,
                  transition: 'all 0.4s var(--ease-spring)',
                  opacity: isLeaving ? 0 : (1 - idx * 0.2),
                  cursor: isTop ? 'auto' : 'default',
                  boxShadow: isTop ? 'var(--shadow-lg)' : 'none',
                  border: isTop ? '1px solid var(--border-strong)' : '1px solid var(--border)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                    <span className="badge badge-warning">Critical Priority</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{draft.reviewRef.source}</span>
                  </div>
                  
                  <div style={{ marginBottom: '24px' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px' }}>Customer Review:</div>
                    <div style={{ fontSize: '0.9rem', color: 'var(--text)', padding: '16px', background: 'var(--paper-sunken)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                      "{draft.reviewRef.rawText}"
                    </div>
                  </div>

                  <div style={{ marginBottom: '32px' }}>
                     <div style={{ fontSize: '0.7rem', color: 'var(--brand)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px' }}>AI Drafted Response:</div>
                     <textarea className="form-textarea" style={{ minHeight: '100px' }} defaultValue={draft.draftText} />
                  </div>

                  {isTop && (
                    <div style={{ display: 'flex', gap: '16px' }}>
                      <button className="btn btn-secondary" style={{ flex: 1, borderColor: 'var(--danger)', color: 'var(--danger)' }} onClick={() => handleAction(draft.id, 'reject')}>
                        ✕ Reject (Re-draft)
                      </button>
                      <button className="btn btn-primary" style={{ flex: 2, background: 'var(--success)' }} onClick={() => handleAction(draft.id, 'approve')}>
                        ✓ Approve & Send
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
