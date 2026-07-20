import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useReviews } from '../context/ReviewContext';
import { chatWithDatabase, hasApiKey } from '../services/geminiService';
import toast from 'react-hot-toast';

export default function ReviewChat() {
  const { user } = useAuth();
  const { reviews, chatHistory, addChatMessage, clearChatHistory } = useReviews();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  // Auto-scroll to bottom
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, loading]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    if (!hasApiKey()) {
      toast.error('API Key required in Settings to use the Oracle.');
      return;
    }
    if (!reviews.length) {
      toast.error('Oracle needs review data to analyze. Please ingest reviews first.');
      return;
    }

    const q = query;
    setQuery('');
    addChatMessage('user', q);
    setLoading(true);

    try {
      const response = await chatWithDatabase(q, reviews, chatHistory);
      addChatMessage('ai', response);
    } catch (err) {
      toast.error(err.message);
      addChatMessage('system', 'Error: Connection to Oracle failed. Check API Key.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 90px)', padding: '0 60px 20px 60px' }}>
      
      {/* Header Area */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }} className="stagger-1">
        <div>
          <h2 style={{ fontSize: '1.2rem', color: 'var(--accent-cyan)', letterSpacing: '2px', textTransform: 'uppercase' }}>
            Interactive AI Oracle
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Query your entire review database using natural language.</p>
        </div>
        <button className="btn btn-glass btn-sm" onClick={clearChatHistory}>
          Clear Memory
        </button>
      </div>

      {/* Chat History View */}
      <div className="glass-panel stagger-2" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        
        <div style={{ flex: 1, overflowY: 'auto', padding: '32px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {chatHistory.length === 0 ? (
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '4rem', marginBottom: '16px', opacity: 0.5 }}>🧠</div>
              <h3 style={{ fontSize: '1.1rem', color: 'var(--text-secondary)' }}>Oracle Standing By</h3>
              <p style={{ fontSize: '0.9rem', maxWidth: '400px', textAlign: 'center', marginTop: '8px' }}>
                Ask complex questions like: "Compare my food quality complaints this week versus last week."
              </p>
            </div>
          ) : (
            chatHistory.map((msg, i) => (
              <div key={i} style={{
                display: 'flex', flexDirection: 'column',
                alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start'
              }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '1px' }}>
                  {msg.role === 'user' ? (user?.businessName || 'User') : msg.role === 'ai' ? 'Oracle AI' : 'System'}
                </div>
                <div style={{
                  maxWidth: '75%', padding: '16px 20px', fontSize: '0.95rem', lineHeight: 1.6,
                  borderRadius: '16px',
                  background: msg.role === 'user' ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${msg.role === 'user' ? 'var(--border-glow)' : 'var(--border-dim)'}`,
                  color: msg.role === 'system' ? 'var(--danger)' : 'var(--text-primary)',
                  boxShadow: msg.role === 'user' ? '0 8px 32px rgba(99,102,241,0.1)' : 'none'
                }}>
                  {msg.text.split('\n').map((line, j) => <span key={j}>{line}<br/></span>)}
                </div>
              </div>
            ))
          )}
          {loading && (
             <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
               <div style={{ fontSize: '0.7rem', color: 'var(--accent-cyan)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '1px' }}>
                  Oracle Scanning Databanks...
                </div>
                <div style={{ padding: '16px 20px', background: 'rgba(0,240,255,0.05)', border: '1px solid rgba(0,240,255,0.2)', borderRadius: '16px' }}>
                  <span className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--accent-cyan)', borderTopColor: 'transparent' }}/>
                </div>
             </div>
          )}
          <div ref={endRef}/>
        </div>

        {/* Input Form */}
        <div style={{ padding: '16px 20px', background: 'var(--bg-primary, #ffffff)', borderTop: '1px solid var(--border)' }}>
          <form onSubmit={handleSend} style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <input
              type="text"
              placeholder="Ask the Oracle (e.g., 'What are the top 3 complaints about our service?')..."
              value={query}
              onChange={e => setQuery(e.target.value)}
              disabled={loading}
              style={{
                flex: 1,
                background: 'var(--bg-secondary, #f8f9fa)',
                border: '1px solid var(--border)',
                borderRadius: '10px',
                padding: '14px 16px',
                fontSize: '0.9rem',
                color: 'var(--text)',
                outline: 'none',
              }}
            />
            <button type="submit" className="btn btn-primary" disabled={loading || !query.trim()} style={{ padding: '14px 28px', borderRadius: '10px', whiteSpace: 'nowrap' }}>
              {loading ? 'Thinking...' : 'Send'}
            </button>
          </form>
        </div>

      </div>
    </div>
  );
}
