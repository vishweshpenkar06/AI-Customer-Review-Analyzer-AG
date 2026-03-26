import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useReviews } from '../context/ReviewContext';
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
  { label: 'Welcome', icon: '👋' },
  { label: 'Business Profile', icon: '🏪' },
  { label: 'Upload Reviews', icon: '📤' },
  { label: 'See Magic', icon: '✨' },
];

export default function Onboarding() {
  const { user, updateUser } = useAuth();
  const { addReviews, setIsAnalyzing } = useReviews();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState({ industry: 'Restaurant & Café', location: '' });
  const [reviewsText, setReviewsText] = useState(SAMPLE_REVIEWS.join('\n\n'));
  const [done, setDone] = useState(false);

  const nextStep = () => setStep(s => Math.min(s + 1, steps.length - 1));

  const saveProfile = () => {
    updateUser({ ...profile, onboardingComplete: false });
    nextStep();
  };

  const analyzeAndFinish = async () => {
    const lines = reviewsText.split('\n').map(l => l.trim()).filter(l => l.length > 10);
    if (lines.length) {
      const batchId = crypto.randomUUID();
      addReviews(lines.map(rawText => ({ rawText, batchId, platformLabel: 'Google' })));
    }
    setStep(3);
    setTimeout(() => {
      setDone(true);
      updateUser({ onboardingComplete: true });
    }, 1500);
  };

  const finish = () => navigate('/dashboard');

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)', padding: '24px',
      backgroundImage: 'radial-gradient(ellipse at 50% 0%, rgba(99,102,241,0.15) 0%, transparent 60%)',
    }}>
      {/* Progress bar */}
      <div style={{ width: '100%', maxWidth: '520px', marginBottom: '32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
          {steps.map((s, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', flex: 1 }}>
              <div style={{
                width: '36px', height: '36px', borderRadius: '50%',
                background: i <= step ? 'var(--gradient-accent)' : 'var(--bg-elevated)',
                border: `2px solid ${i <= step ? 'transparent' : 'var(--border)'}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1rem', transition: 'all 0.4s ease',
                boxShadow: i === step ? '0 0 16px rgba(99,102,241,0.5)' : 'none',
              }}>{s.icon}</div>
              <span style={{ fontSize: '0.65rem', color: i === step ? 'var(--accent-light)' : 'var(--text-muted)', fontWeight: i === step ? 600 : 400 }}>
                {s.label}
              </span>
            </div>
          ))}
        </div>
        <div style={{ height: '3px', background: 'var(--border)', borderRadius: '99px', overflow: 'hidden' }}>
          <div style={{
            height: '100%', background: 'var(--gradient-accent)',
            width: `${(step / (steps.length - 1)) * 100}%`,
            transition: 'width 0.5s ease',
          }}/>
        </div>
      </div>

      <div style={{ width: '100%', maxWidth: '520px', animation: 'fadeIn 0.4s ease' }} key={step}>
        {/* Step 0: Welcome */}
        {step === 0 && (
          <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
            <div style={{ fontSize: '3.5rem', marginBottom: '16px', animation: 'float 2s ease-in-out infinite' }}>🎉</div>
            <h2 style={{ marginBottom: '8px' }}>Welcome to ReviewIQ!</h2>
            <p style={{ marginBottom: '8px' }}>Hello, <strong style={{ color: 'var(--accent-light)' }}>{user?.businessName}</strong>!</p>
            <p style={{ color: 'var(--text-muted)', marginBottom: '32px', fontSize: '0.9rem' }}>
              In just 3 steps, you'll go from raw reviews to deep AI-powered business insights. Let's get started! ⚡
            </p>
            <button className="btn btn-primary btn-lg" onClick={nextStep} style={{ width: '100%' }}>
              Let's go →
            </button>
          </div>
        )}

        {/* Step 1: Business Profile */}
        {step === 1 && (
          <div className="card" style={{ padding: '32px' }}>
            <h2 style={{ marginBottom: '8px' }}>Tell us about your business</h2>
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
              <button className="btn btn-primary" onClick={saveProfile} style={{ marginTop: '8px' }}>
                Save & Continue →
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Upload Reviews */}
        {step === 2 && (
          <div className="card" style={{ padding: '32px' }}>
            <h2 style={{ marginBottom: '8px' }}>Paste your first reviews</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: '16px', fontSize: '0.9rem' }}>
              We've pre-loaded sample reviews so you can see the magic right away. Or replace them with your own!
            </p>
            <textarea className="form-textarea" value={reviewsText}
              onChange={e => setReviewsText(e.target.value)}
              style={{ minHeight: '200px', fontSize: '0.85rem' }}
              placeholder="One review per paragraph…"/>
            <button className="btn btn-primary" onClick={analyzeAndFinish} style={{ width: '100%', marginTop: '16px' }}>
              ✨ Analyze Reviews
            </button>
            <button className="btn btn-ghost" onClick={nextStep} style={{ width: '100%', marginTop: '8px', fontSize: '0.8rem' }}>
              Skip for now
            </button>
          </div>
        )}

        {/* Step 3: Done */}
        {step === 3 && (
          <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
            {!done ? (
              <>
                <div style={{ fontSize: '3rem', marginBottom: '16px' }}>🧠</div>
                <h2 style={{ marginBottom: '8px' }}>Analyzing your reviews…</h2>
                <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>Our AI is working its magic!</p>
                <div className="spinner" style={{ margin: '0 auto' }}/>
              </>
            ) : (
              <>
                <div style={{ fontSize: '3.5rem', marginBottom: '16px', animation: 'float 2s ease-in-out infinite' }}>🚀</div>
                <h2 style={{ marginBottom: '8px' }}>Your dashboard is ready!</h2>
                <p style={{ color: 'var(--text-muted)', marginBottom: '32px', fontSize: '0.9rem' }}>
                  ReviewIQ has analyzed your reviews. Head to your dashboard to see the insights!
                </p>
                <button className="btn btn-primary btn-lg" onClick={finish} style={{ width: '100%' }}>
                  Go to Dashboard 📊
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
