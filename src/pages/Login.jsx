import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await login(form);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success('Welcome back!');
      navigate('/dashboard');
    } catch {
      toast.error('Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--paper-sunken)', padding: '20px',
    }}>
      <div style={{ width: '100%', maxWidth: '380px' }}>
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            width: '40px', height: '40px', borderRadius: '10px',
            background: 'var(--teal)', margin: '0 auto 14px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 700, fontSize: '0.85rem', color: 'white',
          }}>RQ</div>
          <h1 style={{ fontSize: '1.4rem', marginBottom: '6px' }}>Welcome back</h1>
          <p style={{ color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>Sign in to your ReviewIQ account</p>
        </div>

        <div className="card" style={{ padding: '28px' }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="form-group">
              <label className="form-label">Email address</label>
              <input id="login-email" data-testid="login-email" type="email" className="form-input" placeholder="you@business.com"
                value={form.email} onChange={e => setForm({...form, email: e.target.value})} required/>
            </div>
            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label">Password</label>
                <Link to="/forgot-password" style={{ fontSize: '0.8rem', color: 'var(--teal)' }}>Forgot password?</Link>
              </div>
              <input id="login-password" type="password" className="form-input" placeholder="Your password"
                value={form.password} onChange={e => setForm({...form, password: e.target.value})} required/>
            </div>
            <button type="submit" data-testid="login-submit" className="btn btn-primary" style={{ marginTop: '4px' }} disabled={loading}>
              {loading ? <><span className="spinner" style={{width:'14px',height:'14px',borderWidth:'2px'}}/> Signing in...</> : 'Sign in'}
            </button>
          </form>

          <div className="divider-text" style={{ margin: '18px 0' }}>or</div>

          <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => toast('Google sign-in coming soon', { icon: 'Info' })}>
            Continue with Google
          </button>
        </div>

        <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '0.85rem', color: 'var(--text-tertiary)' }}>
          Don't have an account?{' '}
          <Link to="/signup" style={{ fontWeight: 600 }}>Sign up free</Link>
        </p>
        <p style={{ textAlign: 'center', marginTop: '8px' }}>
          <Link to="/" style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>Back to home</Link>
        </p>
      </div>
    </div>
  );
}
