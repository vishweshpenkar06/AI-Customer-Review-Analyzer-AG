import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useReviews } from '../context/ReviewContext';
import { generateResponseDraft, hasApiKey } from '../services/geminiService';
import toast from 'react-hot-toast';

export default function AutoResponder() {
  const { user } = useAuth();
  const { reviews, draftQueue, addToDraftQueue, resolveDraft } = useReviews();
  const [draftingBackground, setDraftingBackground] = useState(false);

  // Background agent that looks for reviews without responses/drafts and drafts them
  useEffect(() => {
    if (!hasApiKey() || draftingBackground || reviews.length === 0) return;

    // simplistic: find a negative review that isn't in draftQueue
    const pendingReview = reviews.find(r => r.starRating && r.starRating <= 3 && !draftQueue.some(d => d.reviewId === r.id));
    
    if (pendingReview) {
      setDraftingBackground(true); // eslint-disable-line react-hooks/set-state-in-effect
      generateResponseDraft(pendingReview.rawText, 'Apologetic', user?.businessName || 'Business', user?.industry || 'General')
        .then(draftText => {
          addToDraftQueue({ reviewId: pendingReview.id, draftText, reviewRef: pendingReview });
        })
        .catch(console.error)
        .finally(() => setDraftingBackground(false));
    }
  }, [reviews, draftQueue, draftingBackground]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAction = (draftId, action) => {
    // Swipe interaction
    setIsAnimating(draftId);
    setTimeout(() => {
      resolveDraft(draftId, action);
      setIsAnimating(null);
      if (action === 'approve') toast.success('Response approved & sent to customer (simulated).');
    }, 400);
  };

  const [isAnimating, setIsAnimating] = useState(null);

  return (
    <div className="page-container" style={{ padding: '0 60px 60px', height: '100%' }}>
      
      <div className="stagger-1" style={{ marginBottom: '32px' }}>
        <h2 style={{ fontSize: '1.2rem', color: 'var(--accent-purple)', letterSpacing: '2px', textTransform: 'uppercase' }}>
          Auto-Responder Queue
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          AI Agent pre-drafts responses for critical reviews. Swipe to approve or reject.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '50vh' }}>
        {draftQueue.length === 0 ? (
           <div className="glass-panel stagger-2" style={{ padding: '60px', textAlign: 'center', width: '100%', maxWidth: '500px' }}>
             <div style={{ fontSize: '3rem', marginBottom: '20px', color: 'var(--success)' }}>✓</div>
             <h3 style={{ fontSize: '1.2rem', marginBottom: '8px' }}>Queue Empty</h3>
             <p style={{ color: 'var(--text-secondary)' }}>All critical reviews have been addressed.</p>
             {draftingBackground && <div style={{ marginTop: '20px', color: 'var(--accent-cyan)', fontSize: '0.8rem' }}><span className="spinner" style={{width:'12px', height:'12px', borderWidth:'2px'}}/> <i>Agent drafting next response...</i></div>}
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
                  background: isTop ? 'rgba(20,24,40,0.8)' : `rgba(20,24,40,${0.8 - (idx * 0.2)})`,
                  transform: isLeaving ? 'translateY(-100px) scale(0.9) opacity(0)' : `translateY(${idx * 20}px) scale(${1 - idx * 0.05})`,
                  zIndex: 10 - idx,
                  transition: 'all 0.4s var(--ease-spring)',
                  opacity: isLeaving ? 0 : (1 - idx * 0.2),
                  cursor: isTop ? 'auto' : 'default',
                  boxShadow: isTop ? '0 20px 40px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.1)' : 'none',
                  border: isTop ? '1px solid var(--border-glow)' : '1px solid var(--border-dim)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                    <span className="badge badge-warning">Critical Priority</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{draft.reviewRef.platformLabel}</span>
                  </div>
                  
                  <div style={{ marginBottom: '24px' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px' }}>Customer Review:</div>
                    <div style={{ fontSize: '0.9rem', color: 'white', padding: '16px', background: 'rgba(0,0,0,0.4)', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
                      "{draft.reviewRef.rawText}"
                    </div>
                  </div>

                  <div style={{ marginBottom: '32px' }}>
                     <div style={{ fontSize: '0.7rem', color: 'var(--accent-cyan)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px' }}>AI Drafted Response:</div>
                     <textarea className="form-input" style={{ minHeight: '100px', background: 'rgba(0,240,255,0.05)', borderColor: 'rgba(0,240,255,0.2)' }} defaultValue={draft.draftText} />
                  </div>

                  {isTop && (
                    <div style={{ display: 'flex', gap: '16px' }}>
                      <button className="btn btn-glass" style={{ flex: 1, borderColor: 'var(--danger)', color: 'var(--danger)' }} onClick={() => handleAction(draft.id, 'reject')}>
                        ✕ Reject (Re-draft)
                      </button>
                      <button className="btn btn-ai" style={{ flex: 2, background: 'var(--success)' }} onClick={() => handleAction(draft.id, 'approve')}>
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
