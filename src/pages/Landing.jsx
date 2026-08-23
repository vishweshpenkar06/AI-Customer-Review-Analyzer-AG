import { Link } from 'react-router-dom';

const features = [
  { title: 'Sentiment Analysis', desc: 'Every review scored and classified — positive, neutral, or negative — with confidence ratings.', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg> },
  { title: 'Theme Extraction', desc: 'Automatically identifies what customers talk about — food, service, wait time, parking.', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg> },
  { title: 'AI Responses', desc: 'Draft professional responses in any tone — apologetic, friendly, grateful — in seconds.', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg> },
  { title: 'Trend Tracking', desc: 'See how sentiment shifts over days, weeks, months. Spot problems before they escalate.', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg> },
  { title: 'Custom Analysis', desc: 'Build your own analysis templates — focus on delivery speed, hygiene, or whatever matters to you.', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg> },
  { title: 'PDF Reports', desc: 'One-click executive briefings. Share with your team or investors in minutes.', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg> },
];

const tiers = [
  {
    name: 'Free', price: '$0', period: '/month',
    tagline: 'Get started, no strings attached',
    features: ['50 reviews/month', '5 AI responses', 'Sentiment analysis', 'Theme extraction', 'Basic dashboard'],
    cta: 'Start free', href: '/signup', highlight: false,
  },
  {
    name: 'Pro', price: '$19', period: '/month',
    tagline: 'For businesses that take feedback seriously',
    features: ['Unlimited reviews', 'Unlimited AI responses', 'Full trend analysis', 'PDF reports', 'Email digests', 'Priority support'],
    cta: 'Start Pro trial', href: '/signup', highlight: true, badge: 'Most Popular',
  },
  {
    name: 'Business', price: '$49', period: '/month',
    tagline: 'Scale across your entire organization',
    features: ['Everything in Pro', 'Platform integrations', 'Multi-location', 'Team access', 'Custom alerts'],
    cta: 'Contact us', href: '/signup', highlight: false, badge: 'Coming soon',
  },
];

const testimonials = [
  { text: 'We caught a food quality issue three days before it would have gone viral. Saved us thousands.', author: 'Sarah K.', role: 'Restaurant Owner' },
  { text: 'The AI responses save me an hour every day. And they sound better than what I used to write.', author: 'Marcus T.', role: 'Hotel Manager' },
  { text: 'Finally, a tool that makes sense of all those reviews instead of just counting stars.', author: 'Priya M.', role: 'E-commerce Director' },
];

export default function Landing() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--paper)' }}>
      {/* Nav */}
      <nav style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '16px 40px', borderBottom: '1px solid var(--border)',
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(250,249,247,0.9)', backdropFilter: 'blur(8px)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '30px', height: '30px', borderRadius: '7px',
            background: 'var(--teal)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 700, color: 'white', fontSize: '0.75rem',
          }}>RQ</div>
          <span style={{ fontWeight: 700, fontSize: '1rem', letterSpacing: '-0.02em' }}>ReviewIQ</span>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <Link to="/login" className="btn btn-ghost btn-sm">Sign in</Link>
          <Link to="/signup" className="btn btn-primary btn-sm">Get started free</Link>
        </div>
      </nav>

      {/* Hero */}
      <section style={{
        padding: '100px 40px 80px', textAlign: 'center',
        maxWidth: '720px', margin: '0 auto',
      }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: '6px',
          padding: '5px 12px', borderRadius: 'var(--radius-pill)',
          background: 'var(--teal-bg)', border: '1px solid rgba(13,148,136,0.15)',
          fontSize: '0.75rem', color: 'var(--teal)', fontWeight: 600,
          marginBottom: '24px',
        }}>
          <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: 'var(--teal)' }}/>
          AI-powered review intelligence
        </div>

        <h1 style={{
          fontSize: 'clamp(2rem, 5vw, 3.25rem)', fontWeight: 700,
          lineHeight: 1.15, marginBottom: '20px', letterSpacing: '-0.03em',
        }}>
          Stop guessing what your customers think
        </h1>

        <p style={{
          fontSize: '1.1rem', color: 'var(--text-secondary)',
          maxWidth: '520px', marginBottom: '32px', lineHeight: 1.7,
        }}>
          ReviewIQ reads your customer reviews, understands the sentiment, extracts the themes,
          and tells you exactly what to do about it.
        </p>

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/signup" className="btn btn-primary btn-xl">
            Analyze my reviews free
          </Link>
          <Link to="/login" className="btn btn-secondary btn-xl">Sign in</Link>
        </div>

        <p style={{ marginTop: '14px', fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>
          No credit card required. 50 reviews free every month.
        </p>

        {/* Review examples */}
        <div style={{
          marginTop: '64px', display: 'flex', gap: '12px',
          flexWrap: 'wrap', justifyContent: 'center',
        }}>
          {[
            { stars: 5, text: '"Absolutely love this place. Best pasta in the city."', sentiment: 'positive' },
            { stars: 2, text: '"Waited 45 minutes for cold food. Manager didn\'t care."', sentiment: 'negative' },
            { stars: 3, text: '"Decent food but slow service. Nice ambiance though."', sentiment: 'neutral' },
          ].map((r, i) => (
            <div key={i} className="card" style={{
              padding: '16px', width: '240px', textAlign: 'left',
              borderLeft: `3px solid ${r.sentiment === 'positive' ? 'var(--teal)' : r.sentiment === 'negative' ? 'var(--rose)' : 'var(--amber)'}`,
            }}>
              <div style={{ marginBottom: '8px', fontSize: '0.8rem', color: 'var(--amber)' }}>
                {'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '10px', lineHeight: 1.5 }}>{r.text}</p>
              <span className={`badge badge-${r.sentiment}`} style={{ fontSize: '0.6rem' }}>
                {r.sentiment}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section style={{ padding: '80px 40px', borderTop: '1px solid var(--border)' }}>
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>
          <h2 style={{ marginBottom: '10px' }}>How it works</h2>
          <p style={{ color: 'var(--text-tertiary)', fontSize: '0.95rem' }}>
            Three steps from raw reviews to actionable insight.
          </p>
        </div>
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '24px', maxWidth: '800px', margin: '0 auto',
        }}>
          {[
            { step: '01', title: 'Upload your reviews', desc: 'Paste text, drop a CSV, or connect your Google Business profile.' },
            { step: '02', title: 'AI analyzes everything', desc: 'Sentiment, themes, emotions, risk scores — all automated.' },
            { step: '03', title: 'Take action', desc: 'Respond to critical reviews, track trends, share reports with your team.' },
          ].map((s, i) => (
            <div key={i} style={{ textAlign: 'center', padding: '24px' }}>
              <div style={{
                fontSize: '0.7rem', fontWeight: 700, color: 'var(--teal)',
                letterSpacing: '0.1em', marginBottom: '12px',
              }}>{s.step}</div>
              <h3 style={{ marginBottom: '8px', fontSize: '1.1rem' }}>{s.title}</h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-tertiary)', lineHeight: 1.6 }}>{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section style={{ padding: '80px 40px', borderTop: '1px solid var(--border)', background: 'var(--paper-raised)' }}>
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>
          <h2 style={{ marginBottom: '10px' }}>Everything you need</h2>
          <p style={{ color: 'var(--text-tertiary)', fontSize: '0.95rem' }}>
            Tools that turn feedback into your competitive advantage.
          </p>
        </div>
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '16px', maxWidth: '960px', margin: '0 auto',
        }}>
          {features.map((f, i) => (
            <div key={i} className="card" style={{ padding: '24px' }}>
              <div style={{
                color: 'var(--teal)', marginBottom: '14px',
                opacity: 0.8,
              }}>{f.icon}</div>
              <h3 style={{ marginBottom: '6px', fontSize: '1rem' }}>{f.title}</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)', lineHeight: 1.6 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      <section style={{ padding: '80px 40px', borderTop: '1px solid var(--border)' }}>
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>
          <h2 style={{ marginBottom: '10px' }}>What people say</h2>
        </div>
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '16px', maxWidth: '900px', margin: '0 auto',
        }}>
          {testimonials.map((t, i) => (
            <div key={i} className="card" style={{ padding: '24px' }}>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '16px', fontStyle: 'italic' }}>
                "{t.text}"
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '32px', height: '32px', borderRadius: '8px',
                  background: 'var(--paper-sunken)', display: 'flex',
                  alignItems: 'center', justifyContent: 'center',
                  fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-tertiary)',
                }}>{t.author.charAt(0)}</div>
                <div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text)' }}>{t.author}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>{t.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section style={{ padding: '80px 40px', borderTop: '1px solid var(--border)', background: 'var(--paper-raised)' }}>
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>
          <h2 style={{ marginBottom: '10px' }}>Simple pricing</h2>
          <p style={{ color: 'var(--text-tertiary)' }}>Start free. Upgrade when you need to.</p>
        </div>
        <div style={{
          display: 'flex', gap: '16px', justifyContent: 'center',
          flexWrap: 'wrap', maxWidth: '860px', margin: '0 auto',
        }}>
          {tiers.map((t) => (
            <div key={t.name} className="card" style={{
              padding: '28px', width: '260px', textAlign: 'center',
              border: t.highlight ? '2px solid var(--teal)' : '1px solid var(--border)',
              position: 'relative',
            }}>
              {t.badge && (
                <div style={{
                  position: 'absolute', top: '-10px', left: '50%', transform: 'translateX(-50%)',
                  background: t.highlight ? 'var(--teal)' : 'var(--paper-sunken)',
                  padding: '3px 12px', borderRadius: 'var(--radius-pill)',
                  fontSize: '0.65rem', fontWeight: 700, color: t.highlight ? 'white' : 'var(--text-tertiary)',
                  border: '1px solid var(--border)',
                }}>{t.badge}</div>
              )}
              <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '4px' }}>{t.name}</div>
              <div style={{ marginBottom: '4px' }}>
                <span style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--text)' }}>{t.price}</span>
                <span style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>{t.period}</span>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)', marginBottom: '20px' }}>{t.tagline}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', marginBottom: '24px', textAlign: 'left' }}>
                {t.features.map((f, i) => (
                  <div key={i} style={{ display: 'flex', gap: '8px', fontSize: '0.8rem', alignItems: 'flex-start' }}>
                    <span style={{ color: 'var(--teal)', fontSize: '0.7rem', lineHeight: '1.6' }}>&#10003;</span>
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

      {/* CTA */}
      <section style={{
        padding: '80px 40px', textAlign: 'center',
        borderTop: '1px solid var(--border)',
      }}>
        <h2 style={{ marginBottom: '12px' }}>Ready to understand your customers?</h2>
        <p style={{ color: 'var(--text-tertiary)', marginBottom: '28px', fontSize: '0.95rem' }}>
          Join hundreds of businesses using ReviewIQ to grow.
        </p>
        <Link to="/signup" className="btn btn-primary btn-xl">Start for free</Link>
      </section>

      {/* Footer */}
      <footer style={{ padding: '20px 40px', borderTop: '1px solid var(--border)', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem' }}>
          2025 ReviewIQ. Built with care.
        </p>
      </footer>
    </div>
  );
}
