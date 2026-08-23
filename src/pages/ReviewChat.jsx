import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useReviews } from '../context/ReviewContext';
import { chatWithDatabase, hasApiKey } from '../services/geminiService';
import voiceService from '../services/voiceService';
import toast from 'react-hot-toast';

// Voice control button component
function VoiceButton({ isListening, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={isListening ? 'Stop listening' : 'Start voice input'}
      style={{
        width: '44px',
        height: '44px',
        borderRadius: '10px',
        border: `2px solid ${isListening ? 'var(--danger, #F43F5E)' : 'var(--border)'}`,
        background: isListening ? 'rgba(244, 63, 94, 0.1)' : 'var(--bg-secondary, #f8f9fa)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'all 0.2s ease',
        flexShrink: 0,
      }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={isListening ? 'var(--danger, #F43F5E)' : 'var(--text-secondary)'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {isListening ? (
          <>
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
            <line x1="12" y1="19" x2="12" y2="22"/>
            <circle cx="12" cy="12" r="10" strokeDasharray="4 4" style={{ animation: 'pulse 1s infinite' }}/>
          </>
        ) : (
          <>
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
            <line x1="12" y1="19" x2="12" y2="22"/>
          </>
        )}
      </svg>
    </button>
  );
}

// Speaker button component
function SpeakerButton({ isSpeaking, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={isSpeaking ? 'Stop speaking' : 'Read response aloud'}
      style={{
        width: '28px',
        height: '28px',
        borderRadius: '6px',
        border: 'none',
        background: isSpeaking ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
        cursor: disabled ? 'not-allowed' : 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'all 0.2s ease',
        flexShrink: 0,
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={isSpeaking ? 'var(--accent, #6366F1)' : 'var(--text-muted)'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {isSpeaking ? (
          <>
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
          </>
        ) : (
          <>
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
          </>
        )}
      </svg>
    </button>
  );
}

export default function ReviewChat() {
  const { user } = useAuth();
  const { reviews, chatHistory, addChatMessage, clearChatHistory } = useReviews();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [voiceSupported, setVoiceSupported] = useState(true);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  // Initialize voice service
  useEffect(() => {
    const supported = voiceService.isSupported();
    setVoiceSupported(supported);
    let cleanupVoice;

    if (supported) {
      voiceService.initRecognition({
        continuous: false,
        interimResults: true,
        lang: 'en-US',
      });

      voiceService.onResult = (result) => {
        if (result.isFinal) {
          setQuery(prev => prev + result.final);
          setInterimText('');
        } else {
          setInterimText(result.interim);
        }
      };

      // onStateChange is now a listener registry (mic + speaker both subscribe)
      const unsubscribeMic = voiceService.onStateChange((state) => {
        setIsListening(state === 'listening');
        if (state === 'stopped' || state === 'error') {
          setInterimText('');
        }
        if (state === 'speaking' || state === 'idle') setIsSpeaking(state === 'speaking');
      });
      cleanupVoice = unsubscribeMic;
    }

    // Load voices for TTS
    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = () => {
        voiceService.getEnglishVoices();
      };
    }

    return () => {
      voiceService.stopListening();
      voiceService.stopSpeaking();
      if (cleanupVoice) cleanupVoice();
    };
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, loading]);

  // Toggle voice input
  const toggleVoiceInput = useCallback(() => {
    if (!voiceSupported) {
      toast.error('Voice input not supported in this browser');
      return;
    }
    voiceService.toggleListening();
  }, [voiceSupported]);

  // Toggle voice output for a message
  const toggleVoiceOutput = useCallback((text) => {
    if (isSpeaking) {
      voiceService.stopSpeaking();
      setIsSpeaking(false);
    } else {
      voiceService.speak(text);
    }
  }, [isSpeaking]);

  // Handle send
  const handleSend = async (e) => {
    e.preventDefault();
    const textToSend = query.trim() || interimText.trim();
    if (!textToSend) return;

    if (!hasApiKey()) {
      toast.error('API Key required in Settings to use the Oracle.');
      return;
    }
    if (!reviews.length) {
      toast.error('Oracle needs review data to analyze. Please ingest reviews first.');
      return;
    }

    // Stop listening if active
    if (isListening) voiceService.stopListening();

    const q = textToSend;
    setQuery('');
    setInterimText('');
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

  // Handle keyboard shortcut
  const handleKeyDown = (e) => {
    // Space to start/stop listening when input is empty
    if (e.code === 'Space' && !query && e.target === inputRef.current) {
      e.preventDefault();
      toggleVoiceInput();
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
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            Query your entire review database using natural language or voice.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          {voiceSupported && (
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
              </svg>
              Voice enabled
            </div>
          )}
          <button className="btn btn-glass btn-sm" onClick={clearChatHistory}>
            Clear Memory
          </button>
        </div>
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
              {voiceSupported && (
                <p style={{ fontSize: '0.8rem', color: 'var(--accent)', marginTop: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                  </svg>
                  Try clicking the microphone to ask by voice
                </p>
              )}
            </div>
          ) : (
            chatHistory.map((msg, i) => (
              <div key={i} style={{
                display: 'flex', flexDirection: 'column',
                alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start'
              }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '1px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {msg.role === 'user' ? (user?.businessName || 'User') : msg.role === 'ai' ? 'Oracle AI' : 'System'}
                  {msg.role === 'ai' && (
                    <SpeakerButton
                      isSpeaking={isSpeaking}
                      onClick={() => toggleVoiceOutput(msg.text)}
                      disabled={loading}
                    />
                  )}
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
          {/* Interim voice text */}
          {interimText && (
            <div style={{ padding: '8px 12px', marginBottom: '8px', fontSize: '0.85rem', color: 'var(--accent)', background: 'rgba(99,102,241,0.05)', borderRadius: '8px', border: '1px dashed var(--accent)' }}>
              <span style={{ opacity: 0.6 }}>Hearing: </span>{interimText}
            </div>
          )}

          <form onSubmit={handleSend} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            {/* Voice Input Button */}
            {voiceSupported && (
              <VoiceButton
                isListening={isListening}
                onClick={toggleVoiceInput}
                disabled={loading}
              />
            )}

            <input
              ref={inputRef}
              type="text"
              placeholder={isListening ? "Listening... speak now" : "Ask the Oracle or click mic to speak..."}
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
              style={{
                flex: 1,
                background: isListening ? 'rgba(244, 63, 94, 0.03)' : 'var(--bg-secondary, #f8f9fa)',
                border: `1px solid ${isListening ? 'var(--danger, #F43F5E)' : 'var(--border)'}`,
                borderRadius: '10px',
                padding: '14px 16px',
                fontSize: '0.9rem',
                color: 'var(--text)',
                outline: 'none',
                transition: 'all 0.2s ease',
              }}
            />

            <button type="submit" className="btn btn-primary" disabled={loading || (!query.trim() && !interimText.trim())} style={{ padding: '14px 28px', borderRadius: '10px', whiteSpace: 'nowrap' }}>
              {loading ? 'Thinking...' : 'Send'}
            </button>
          </form>

          {/* Voice hints */}
          {voiceSupported && chatHistory.length === 0 && (
            <div style={{ marginTop: '8px', fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', gap: '16px' }}>
              <span>Click 🎤 to speak</span>
              <span>•</span>
              <span>Click 🔊 on responses to hear them</span>
            </div>
          )}
        </div>

      </div>

      {/* Pulse animation for recording indicator */}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
}
