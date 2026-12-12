import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useReviews } from '../context/ReviewContext';
import { analyzeReviewBatch } from '../services/geminiService';
import toast from 'react-hot-toast';

const INDUSTRIES = ['Restaurant & Café', 'Hotel & Hospitality', 'Retail', 'E-commerce', 'Health & Beauty', 'Fitness & Gym', 'Healthcare & Clinic', 'Services', 'Other'];

const SAMPLE_REVIEWS = [
  "The food was absolutely incredible! Best pasta I've had in years. The staff were warm and attentive, though the wait was a bit long on a Friday night.",
  "Terrible experience. Waited 45 minutes for our food and it came out cold. The manager didn't seem to care. Will not return.",
  "Lovely ambiance and great wine selection. The service was a little slow but the quality made up for it. Would recommend for a date night.",
  "Really impressed with the cleanliness and the new menu. The parking situation is a nightmare though — took 20 minutes to find a spot.",
  "Consistent quality every time I visit. The staff always remember my usual order. This is my go-to spot for business lunches.",
];

const steps = [
  { label: 'Welcome', icon: '👋', color: '#6366F1' },
  { label: 'Business Profile', icon: '🏪', color: '#0D9488' },
  { label: 'Upload Reviews', icon: '📤', color: '#F59E0B' },
  { label: 'See Magic', icon: '✨', color: '#EC4899' },
];

// Step indicator component
function StepIndicator({ currentStep, steps }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '32px' }}>
      {steps.map((s, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
          <div style={{
            width: '32px', height: '32px', borderRadius: '50%',
            background: i <= currentStep ? s.color : 'var(--bg-secondary)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '0.9rem', transition: 'all 0.3s ease',
            color: i <= currentStep ? 'white' : 'var(--text-muted)',
            boxShadow: i === currentStep ? `0 0 0 3px ${s.color}33` : 'none',
          }}>{s.icon}</div>
          {i < steps.length - 1 && (
            <div style={{
              flex: 1, height: '3px', borderRadius: '99px',
              background: i < currentStep ? s.color : 'var(--border)',
              transition: 'background 0.3s ease',
            }}/>
          )}
        </div>
      ))}
    </div>
  );
}

// Tip box component
function TipBox({ icon, text }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'flex-start', gap: '10px',
      padding: '12px', borderRadius: '8px',
      background: 'rgba(99, 102, 241, 0.05)',
      border: '1px solid rgba(99, 102, 241, 0.1)',
      marginTop: '16px',
    }}>
      <span style={{ fontSize: '1rem' }}>{icon}</span>
      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
        {text}
      </p>
    </div>
  );
}

export default function Onboarding() {
  const { user, updateUser } = useAuth();
  const { addReviews, addAnalysis } = useReviews();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState({ industry: 'Restaurant & Café', location: '' });
  const [reviewsText, setReviewsText] = useState(SAMPLE_REVIEWS.join('\n\n'));
  const [done, setDone] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  const nextStep = () => setStep(s => Math.min(s + 1, steps.length - 1));
  const prevStep = () => setStep(s => Math.max(s - 1, 0));

  const saveProfile = async () => {
    const ok = await updateUser({ ...profile });
    if (!ok) { toast.error('Failed to save profile.'); return; }
    toast.success('Profile saved!');
    nextStep();
  };

  const analyzeAndFinish = async () => {
    const lines = reviewsText.split('\n').map(l => l.trim()).filter(l => l.length > 10);
    if (!lines.length) {
      toast.error('Please add at least one review (10+ characters).');
      return;
    }
    
    setAnalyzing(true);
    try {
      const added = await addReviews(lines.map(rawText => ({ rawText, source: 'manual' })));
      // Onboarding used to skip analysis, so the dashboard stayed empty after setup.
      const analyses = await analyzeReviewBatch(added, user?.industry || profile.industry || 'General');
      for (let i = 0; i < analyses.length; i++) {
        if (!added[i]) continue;
        try { await addAnalysis({ ...analyses[i], reviewId: added[i].id }); } catch { /* one bad row must not block onboarding */ }
      }
      await updateUser({ onboardingComplete: true });
      setStep(3);
      setDone(true);
      toast.success(`${added.length} reviews added!`);
    } catch {
      toast.error('Failed to add reviews.');
    } finally {
      setAnalyzing(false);
    }
  };

  const finish = () => navigate('/dashboard');

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-primary, #faf9f7)', padding: '24px',
    }}>
      <div style={{ width: '100%', maxWidth: '520px' }}>
        {/* Progress */}
        <StepIndicator currentStep={step} steps={steps} />

        {/* Step Content */}
        <div style={{ animation: 'fadeIn 0.4s ease' }} key={step}>
          
          {/* Step 0: Welcome */}
          {step === 0 && (
            <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
              <div style={{
                width: '80px', height: '80px', borderRadius: '50%',
                background: 'linear-gradient(135deg, #6366F1, #8B5CF6)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 20px', fontSize: '2.5rem',
                boxShadow: '0 8px 32px rgba(99, 102, 241, 0.3)',
              }}>🎉</div>
              <h2 style={{ marginBottom: '8px', fontSize: '1.5rem' }}>Welcome to ReviewIQ!</h2>
              <p style={{ marginBottom: '8px' }}>
                Hello, <strong style={{ color: 'var(--accent)' }}>{user?.businessName || 'there'}</strong>!
              </p>
              <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '0.9rem', lineHeight: 1.6 }}>
                Turn customer reviews into actionable business insights with AI.
                Let's set up your account in just 3 quick steps.
              </p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px', textAlign: 'left' }}>
                {[
                  { icon: '📊', text: 'Analyze sentiment and themes automatically' },
                  { icon: '🤖', text: 'Get AI-powered response suggestions' },
                  { icon: '📈', text: 'Track trends and generate reports' },
                ].map((f, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', borderRadius: '8px', background: 'var(--bg-secondary)' }}>
                    <span style={{ fontSize: '1.2rem' }}>{f.icon}</span>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{f.text}</span>
                  </div>
                ))}
              </div>

              <button className="btn btn-primary" onClick={nextStep} style={{ width: '100%', padding: '14px' }}>
                Get Started →
              </button>
            </div>
          )}

          {/* Step 1: Business Profile */}
          {step === 1 && (
            <div className="card" style={{ padding: '32px' }}>
              <h2 style={{ marginBottom: '8px', fontSize: '1.3rem' }}>Tell us about your business</h2>
              <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '0.9rem' }}>
                We'll use this to tailor AI analysis and response suggestions.
              </p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Industry</label>
                  <select className="form-select" value={profile.industry}
                    onChange={e => setProfile({ ...profile, industry: e.target.value })}>
                    {INDUSTRIES.map(ind => <option key={ind}>{ind}</option>)}
                  </select>
                </div>
                
                <div className="form-group">
                  <label className="form-label">City / Location <span style={{ color: 'var(--text-muted)' }}>(optional)</span></label>
                  <input type="text" className="form-input" placeholder="New York, London, Mumbai…"
                    value={profile.location} onChange={e => setProfile({ ...profile, location: e.target.value })}/>
                </div>

                <TipBox 
                  icon="💡" 
                  text="Industry helps our AI understand your business context and suggest more relevant responses."
                />

                <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                  <button className="btn btn-secondary" onClick={prevStep} style={{ flex: 1 }}>
                    ← Back
                  </button>
                  <button className="btn btn-primary" onClick={saveProfile} style={{ flex: 2 }}>
                    Save & Continue →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Upload Reviews */}
          {step === 2 && (
            <div className="card" style={{ padding: '32px' }}>
              <h2 style={{ marginBottom: '8px', fontSize: '1.3rem' }}>Add your first reviews</h2>
              <p style={{ color: 'var(--text-muted)', marginBottom: '16px', fontSize: '0.9rem' }}>
                We've pre-loaded sample reviews so you can see the magic right away. Replace them with your own!
              </p>

              <div style={{ position: 'relative' }}>
                <textarea 
                  className="form-textarea" 
                  value={reviewsText}
                  onChange={e => setReviewsText(e.target.value)}
                  style={{ minHeight: '200px', fontSize: '0.85rem', fontFamily: 'inherit' }}
                  placeholder="One review per paragraph..."
                />
                <div style={{ 
                  position: 'absolute', bottom: '8px', right: '8px',
                  fontSize: '0.7rem', color: 'var(--text-muted)',
                  background: 'var(--bg-primary)', padding: '4px 8px', borderRadius: '4px',
                }}>
                  {reviewsText.split('\n').filter(l => l.trim().length > 10).length} reviews
                </div>
              </div>

              <TipBox 
                icon="📝" 
                text="Paste reviews from Google, Yelp, TripAdvisor, or any source. One review per line works best."
              />

              <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                <button className="btn btn-secondary" onClick={prevStep} style={{ flex: 1 }}>
                  ← Back
                </button>
                <button 
                  className="btn btn-primary" 
                  onClick={analyzeAndFinish} 
                  disabled={analyzing}
                  style={{ flex: 2, padding: '14px' }}
                >
                  {analyzing ? (
                    <><span className="spinner" style={{width:'14px',height:'14px',borderWidth:'2px'}}/> Analyzing...</>
                  ) : (
                    '✨ Analyze Reviews'
                  )}
                </button>
              </div>

              <button 
                className="btn btn-ghost" 
                onClick={() => { setStep(3); updateUser({ onboardingComplete: true }); }} 
                style={{ width: '100%', marginTop: '8px', fontSize: '0.8rem' }}
              >
                Skip for now →
              </button>
            </div>
          )}

          {/* Step 3: Done */}
          {step === 3 && (
            <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
              {!done ? (
                <>
                  <div style={{
                    width: '80px', height: '80px', borderRadius: '50%',
                    background: 'linear-gradient(135deg, #F59E0B, #D97706)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    margin: '0 auto 20px', fontSize: '2.5rem',
                    boxShadow: '0 8px 32px rgba(245, 158, 11, 0.3)',
                    animation: 'pulse 2s infinite',
                  }}>🧠</div>
                  <h2 style={{ marginBottom: '8px' }}>Analyzing your reviews…</h2>
                  <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>Our AI is working its magic!</p>
                  <div className="spinner" style={{ margin: '0 auto' }}/>
                </>
              ) : (
                <>
                  <div style={{
                    width: '80px', height: '80px', borderRadius: '50%',
                    background: 'linear-gradient(135deg, #10B981, #059669)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    margin: '0 auto 20px', fontSize: '2.5rem',
                    boxShadow: '0 8px 32px rgba(16, 185, 129, 0.3)',
                  }}>🚀</div>
                  <h2 style={{ marginBottom: '8px' }}>Your dashboard is ready!</h2>
                  <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '0.9rem' }}>
                    ReviewIQ has analyzed your reviews. Head to your dashboard to see the insights!
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' }}>
                    {[
                      { icon: '📊', text: 'View sentiment breakdown' },
                      { icon: '🔍', text: 'Explore review themes' },
                      { icon: '💡', text: 'Get AI recommendations' },
                    ].map((f, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px', borderRadius: '8px', background: 'var(--bg-secondary)' }}>
                        <span>{f.icon}</span>
                        <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{f.text}</span>
                      </div>
                    ))}
                  </div>

                  <button className="btn btn-primary" onClick={finish} style={{ width: '100%', padding: '14px' }}>
                    Go to Dashboard →
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Animations */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
      `}</style>
    </div>
  );
}
