import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '', businessName: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (form.password.length < 6) { toast.error('Password must be at least 6 characters.'); return; }
    setLoading(true);
    setTimeout(() => {
      signup(form);
      setLoading(false);
      toast.success("Account created! Let\u2019s set up your profile.");
      navigate('/onboarding');
    }, 700);
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)', padding: '20px',
      backgroundImage: 'radial-gradient(ellipse at 70% 20%, rgba(99,102,241,0.1) 0%, transparent 50%), radial-gradient(ellipse at 30% 80%, rgba(139,92,246,0.08) 0%, transparent 50%)',
    }}>
      <div style={{ width: '100%', maxWidth: '420px', animation: 'fadeIn 0.5s ease' }}>
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            width: '56px', height: '56px', borderRadius: '16px',
            background: 'var(--gradient-accent)', margin: '0 auto 12px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 800, fontSize: '1.2rem', color: 'white',
          }}>IQ</div>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '4px' }}>Start for free</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No credit card required · 50 reviews free/month</p>
        </div>

        <div className="card">
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="form-group">
              <label className="form-label">Business name</label>
              <input id="signup-business" type="text" className="form-input" placeholder="Café Milano, Joe's Gym…"
                value={form.businessName} onChange={e => setForm({...form, businessName: e.target.value})} required/>
            </div>
            <div className="form-group">
              <label className="form-label">Email address</label>
              <input id="signup-email" type="email" className="form-input" placeholder="you@business.com"
                value={form.email} onChange={e => setForm({...form, email: e.target.value})} required/>
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input id="signup-password" type="password" className="form-input" placeholder="Min. 6 characters"
                value={form.password} onChange={e => setForm({...form, password: e.target.value})} required/>
            </div>
            <button type="submit" className="btn btn-primary" style={{ marginTop: '4px' }} disabled={loading}>
              {loading ? <><span className="spinner" style={{width:'16px',height:'16px',borderWidth:'2px'}}/> Creating account…</> : 'Create free account →'}
            </button>
          </form>

          <div className="divider-text" style={{ margin: '20px 0' }}>or</div>
          <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => toast('Google OAuth coming in Phase 2!', {icon:'ℹ️'})}>
            <span>🔵</span> Continue with Google
          </button>
        </div>

        <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: 'var(--accent-light)', fontWeight: 600 }}>Sign in</Link>
        </p>
        <p style={{ textAlign: 'center', marginTop: '8px' }}>
          <Link to="/" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>← Back to home</Link>
        </p>
      </div>
    </div>
  );
}
