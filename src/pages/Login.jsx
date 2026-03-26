import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      const result = login(form);
      setLoading(false);
      if (result.error) { toast.error(result.error); return; }
      toast.success('Welcome back!');
      navigate('/dashboard');
    }, 600);
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-base)', padding: '20px',
      backgroundImage: 'radial-gradient(ellipse at 30% 20%, rgba(99,102,241,0.1) 0%, transparent 50%), radial-gradient(ellipse at 70% 80%, rgba(139,92,246,0.08) 0%, transparent 50%)',
    }}>
      <div style={{ width: '100%', maxWidth: '420px', animation: 'fadeIn 0.5s ease' }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            width: '56px', height: '56px', borderRadius: '16px',
            background: 'var(--gradient-accent)', margin: '0 auto 12px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 800, fontSize: '1.2rem', color: 'white',
          }}>IQ</div>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '4px' }}>Welcome back</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Sign in to your ReviewIQ account</p>
        </div>

        <div className="card">
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="form-group">
              <label className="form-label">Email address</label>
              <input id="login-email" type="email" className="form-input" placeholder="you@business.com"
                value={form.email} onChange={e => setForm({...form, email: e.target.value})} required/>
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input id="login-password" type="password" className="form-input" placeholder="••••••••"
                value={form.password} onChange={e => setForm({...form, password: e.target.value})} required/>
            </div>
            <button type="submit" className="btn btn-primary" style={{ marginTop: '4px' }} disabled={loading}>
              {loading ? <><span className="spinner" style={{width:'16px',height:'16px',borderWidth:'2px'}}/> Signing in…</> : 'Sign in →'}
            </button>
          </form>

          <div className="divider-text" style={{ margin: '20px 0' }}>or</div>

          <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => toast('Google OAuth coming in Phase 2!', {icon: 'ℹ️'})}>
            <span>🔵</span> Continue with Google
          </button>
        </div>

        <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Don't have an account?{' '}
          <Link to="/signup" style={{ color: 'var(--accent-light)', fontWeight: 600 }}>Sign up free</Link>
        </p>
        <p style={{ textAlign: 'center', marginTop: '8px' }}>
          <Link to="/" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>← Back to home</Link>
        </p>
      </div>
    </div>
  );
}
