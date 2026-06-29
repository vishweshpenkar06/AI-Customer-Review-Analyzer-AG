import { Link } from 'react-router-dom';

const features = [
  { icon: '🧠', title: 'AI Sentiment Analysis', desc: 'Classify every review as positive, neutral, or negative with confidence scores.' },
  { icon: '🎯', title: 'Theme Extraction', desc: 'Discover what topics — staff, food, parking, service — customers mention most.' },
  { icon: '💬', title: 'AI Response Generator', desc: 'Get intelligent, tone-matched responses to every review in one click.' },
  { icon: '📈', title: 'Trend Analysis', desc: 'Spot patterns over time with 6+ interactive charts including sentiment, ratings, and emotions.' },
  { icon: '🔬', title: 'Custom Analysis Templates', desc: 'Define domain-specific analysis prompts for delivery speed, quality, hygiene, and more.' },
  { icon: '📋', title: 'Exportable Reports', desc: 'Download polished PDF briefings or CSV exports to share with your team.' },
  { icon: '⚡', title: 'Command Palette', desc: 'Navigate instantly with Cmd+K — search pages, run actions, and control the app.' },
  { icon: '🧠', title: 'AI Oracle Chat', desc: 'Ask natural language questions about your review data and get AI-powered insights.' },
  { icon: '🛡', title: 'Resilient AI Pipeline', desc: 'Automatic retries, response caching, and token tracking keep analysis reliable.' },
];

const tiers = [
  {
    name: 'Free', price: '$0', period: '/month',
    tagline: 'Perfect to get started',
    features: ['50 reviews/month', '5 AI responses', 'Sentiment analysis', 'Theme extraction', 'Basic dashboard'],
    cta: 'Get started free', href: '/signup', highlight: false,
  },
  {
    name: 'Pro', price: '$19', period: '/month',
    tagline: 'For serious business owners',
    features: ['Unlimited reviews', 'Unlimited AI responses', 'Full trend analysis', 'PDF reports', 'Email digests', 'Priority support'],
    cta: 'Start Pro trial', href: '/signup', highlight: true, badge: 'Most Popular',
  },
  {
    name: 'Business', price: '$49', period: '/month',
    tagline: 'Scale across locations',
    features: ['Everything in Pro', 'Platform integrations', 'Multi-location', 'Team access', 'Custom alerts'],
    cta: 'Contact us', href: '/signup', highlight: false, badge: 'Coming soon',
  },
];

export default function Landing() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-base)' }}>
      {/* Navbar */}
      <nav style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '16px 48px', borderBottom: '1px solid var(--border)',
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(10,15,30,0.9)', backdropFilter: 'blur(12px)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '34px', height: '34px', borderRadius: '10px',
            background: 'var(--gradient-accent)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 800, color: 'white', fontSize: '0.85rem',
          }}>IQ</div>
          <span style={{ fontWeight: 800, fontSize: '1.1rem' }}>ReviewIQ</span>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <Link to="/login" className="btn btn-ghost btn-sm">Sign in</Link>
          <Link to="/signup" className="btn btn-primary btn-sm">Get started free →</Link>
        </div>
      </nav>

      {/* Hero */}
      <section style={{
        minHeight: '92vh', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        padding: '80px 24px 60px', textAlign: 'center',
        backgroundImage: `
          radial-gradient(ellipse at 50% 0%, rgba(99,102,241,0.18) 0%, transparent 55%),
          radial-gradient(ellipse at 80% 80%, rgba(139,92,246,0.1) 0%, transparent 45%)`,
      }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: '6px',
          padding: '6px 14px', borderRadius: '99px',
          background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.25)',
          fontSize: '0.8rem', color: 'var(--accent-light)', fontWeight: 600,
          marginBottom: '24px', animation: 'fadeIn 0.5s ease',
        }}>
          ✨ AI-Powered · Free to start
        </div>

        <h1 style={{
          fontSize: 'clamp(2.5rem, 6vw, 4.5rem)', fontWeight: 900,
          lineHeight: 1.1, marginBottom: '24px',
          animation: 'fadeIn 0.6s ease 0.1s both',
          maxWidth: '800px',
        }}>
          Turn customer reviews into{' '}
          <span className="gradient-text">business intelligence</span>
        </h1>

        <p style={{
          fontSize: 'clamp(1rem, 2vw, 1.25rem)', color: 'var(--text-secondary)',
          maxWidth: '580px', marginBottom: '40px', lineHeight: 1.7,
          animation: 'fadeIn 0.6s ease 0.2s both',
        }}>
          Analyze sentiment, extract insights, spot trends, and generate AI responses — in seconds. No data analyst needed.
        </p>

        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap', animation: 'fadeIn 0.6s ease 0.3s both' }}>
          <Link to="/signup" className="btn btn-primary btn-xl">
            Analyze my reviews free →
          </Link>
          <Link to="/login" className="btn btn-secondary btn-xl">Sign in</Link>
        </div>

        <p style={{ marginTop: '16px', fontSize: '0.8rem', color: 'var(--text-muted)', animation: 'fadeIn 0.6s ease 0.4s both' }}>
          No credit card · 50 reviews free/month · Cancel anytime
        </p>

        {/* Demo strip */}
        <div style={{
          marginTop: '60px',display: 'flex', gap: '16px',
          flexWrap: 'wrap', justifyContent: 'center', maxWidth: '900px',
          animation: 'fadeIn 0.6s ease 0.5s both',
        }}>
          {[
            { stars: '⭐⭐☆☆☆', text: '"The wait time was ridiculous and the food was cold when it arrived..."', sentiment: 'negative' },
            { stars: '⭐⭐⭐⭐⭐', text: '"Absolutely amazing experience! Best coffee in the city — staff are awesome!"', sentiment: 'positive' },
            { stars: '⭐⭐⭐☆☆', text: '"Decent food but the service could be faster. Ambiance is nice though."', sentiment: 'neutral' },
          ].map((r, i) => (
            <div key={i} className="card" style={{
              padding: '16px', width: '260px', textAlign: 'left',
              borderColor: r.sentiment === 'positive' ? 'rgba(16,185,129,0.3)' :
                           r.sentiment === 'negative' ? 'rgba(244,63,94,0.3)' : 'rgba(245,158,11,0.3)',
            }}>
              <div style={{ marginBottom: '8px', fontSize: '0.85rem' }}>{r.stars}</div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '10px', lineHeight: 1.5 }}>{r.text}</p>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <span className={`badge badge-${r.sentiment}`} style={{ fontSize: '0.65rem' }}>
                  {r.sentiment === 'positive' ? '↑ Positive' : r.sentiment === 'negative' ? '↓ Negative' : '→ Neutral'}
                </span>
                <span className="badge badge-info" style={{ fontSize: '0.65rem' }}>AI Analyzed</span>
              </div>
            </div>
          ))}
        </div>

        <div style={{
          marginTop: '16px', display: 'flex', alignItems: 'center', gap: '6px',
          color: 'var(--text-muted)', fontSize: '0.75rem',
        }}>
          <span>↕</span> Powered by Google Gemini AI
        </div>
      </section>

      {/* Features */}
      <section style={{ padding: '80px 48px', borderTop: '1px solid var(--border)' }}>
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>
          <h2 style={{ marginBottom: '12px' }}>Everything you need to understand your customers</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '1rem', maxWidth: '480px', margin: '0 auto' }}>
            Stop guessing. Start knowing. ReviewIQ gives you the tools to turn feedback into action.
          </p>
        </div>
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '20px', maxWidth: '1000px', margin: '0 auto',
        }}>
          {features.map((f, i) => (
            <div key={i} className="card" style={{ padding: '24px' }}>
              <div style={{
                fontSize: '2rem', marginBottom: '12px',
                background: 'var(--gradient-accent)', borderRadius: '12px',
                width: '52px', height: '52px', display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>{f.icon}</div>
              <h3 style={{ marginBottom: '8px', fontSize: '1rem' }}>{f.title}</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section style={{ padding: '80px 48px', borderTop: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>
          <h2 style={{ marginBottom: '12px' }}>Simple, transparent pricing</h2>
          <p style={{ color: 'var(--text-muted)' }}>Start free. Upgrade when you're ready.</p>
        </div>
        <div style={{
          display: 'flex', gap: '20px', justifyContent: 'center',
          flexWrap: 'wrap', maxWidth: '900px', margin: '0 auto',
        }}>
          {tiers.map((t) => (
            <div key={t.name} className="card" style={{
              padding: '32px', width: '270px', textAlign: 'center',
              border: t.highlight ? '1px solid var(--accent)' : '1px solid var(--border)',
              position: 'relative',
              boxShadow: t.highlight ? 'var(--shadow-glow)' : 'none',
            }}>
              {t.badge && (
                <div style={{
                  position: 'absolute', top: '-12px', left: '50%', transform: 'translateX(-50%)',
                  background: t.highlight ? 'var(--gradient-accent)' : 'var(--bg-elevated)',
                  padding: '4px 14px', borderRadius: '99px',
                  fontSize: '0.7rem', fontWeight: 700, color: t.highlight ? 'white' : 'var(--text-muted)',
                  border: '1px solid var(--border)',
                }}>{t.badge}</div>
              )}
              <div style={{ fontWeight: 800, fontSize: '1.1rem', marginBottom: '4px' }}>{t.name}</div>
              <div style={{ marginBottom: '4px' }}>
                <span style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--text-primary)' }}>{t.price}</span>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{t.period}</span>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '24px' }}>{t.tagline}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '28px', textAlign: 'left' }}>
                {t.features.map((f, i) => (
                  <div key={i} style={{ display: 'flex', gap: '8px', fontSize: '0.85rem', alignItems: 'flex-start' }}>
                    <span style={{ color: 'var(--success)', fontSize: '0.75rem', lineHeight: '1.6' }}>✓</span>
                    <span style={{ color: 'var(--text-secondary)' }}>{f}</span>
                  </div>
                ))}
              </div>
              <Link to={t.href}
                className={`btn ${t.highlight ? 'btn-primary' : 'btn-secondary'}`}
                style={{ width: '100%' }}>
                {t.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Footer */}
      <section style={{
        padding: '80px 48px', textAlign: 'center',
        borderTop: '1px solid var(--border)',
        backgroundImage: 'radial-gradient(ellipse at 50% 50%, rgba(99,102,241,0.12) 0%, transparent 60%)',
      }}>
        <h2 style={{ marginBottom: '16px' }}>Ready to understand your customers?</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '32px', fontSize: '1rem' }}>
          Join thousands of business owners who use ReviewIQ to grow faster.
        </p>
        <Link to="/signup" className="btn btn-primary btn-xl">Start for free — no credit card needed →</Link>
      </section>

      <footer style={{ padding: '24px 48px', borderTop: '1px solid var(--border)', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
          © 2025 ReviewIQ · Built with ❤️ and AI · Powered by Google Gemini
        </p>
      </footer>
    </div>
  );
}
