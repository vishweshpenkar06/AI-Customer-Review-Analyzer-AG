// Voice Service — Browser Web Speech API (100% free, no API keys)
// Speech Recognition (input) + Speech Synthesis (output)

class VoiceService {
  constructor() {
    this.recognition = null;
    this.synthesis = window.speechSynthesis;
    this.isListening = false;
    this.isSpeaking = false;
    this.onResult = null;
    // Multiple features (mic input, speaker output) share the singleton — a single
    // callback slot meant whoever registered last silently broke the other
    this.stateListeners = new Set();
    this.selectedVoice = null;
    this.rate = 1;
    this.pitch = 1;
  }

  onStateChange(fn) {
    this.stateListeners.add(fn);
    return () => this.stateListeners.delete(fn);
  }

  emitState(state, detail) {
    this.stateListeners.forEach(fn => {
      try { fn(state, detail); } catch { /* listener errors never break the service */ }
    });
  }

  // Check browser support
  isSupported() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    return !!SpeechRecognition && !!this.synthesis;
  }

  // Initialize speech recognition
  initRecognition(options = {}) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return false;

    this.recognition = new SpeechRecognition();
    this.recognition.continuous = options.continuous || false;
    this.recognition.interimResults = options.interimResults || true;
    this.recognition.lang = options.lang || 'en-US';
    this.recognition.maxAlternatives = 1;

    this.recognition.onresult = (event) => {
      let finalTranscript = '';
      let interimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      if (this.onResult) {
        this.onResult({
          final: finalTranscript,
          interim: interimTranscript,
          isFinal: finalTranscript.length > 0,
        });
      }
    };

    this.recognition.onerror = (event) => {
      console.warn('Speech recognition error:', event.error);
      this.isListening = false;
      this.emitState('error', event.error);
    };

    this.recognition.onend = () => {
      this.isListening = false;
      this.emitState('stopped');
    };

    this.recognition.onstart = () => {
      this.isListening = true;
      this.emitState('listening');
    };

    return true;
  }

  // Start listening
  startListening() {
    if (!this.recognition) {
      this.initRecognition();
    }
    if (this.recognition && !this.isListening) {
      try {
        this.recognition.start();
      } catch (e) {
        console.warn('Recognition start failed:', e);
      }
    }
  }

  // Stop listening
  stopListening() {
    if (this.recognition && this.isListening) {
      this.recognition.stop();
    }
  }

  // Toggle listening
  toggleListening() {
    if (this.isListening) {
      this.stopListening();
    } else {
      this.startListening();
    }
  }

  // Speak text (text-to-speech)
  speak(text, options = {}) {
    if (!this.synthesis || !text) return;

    // Cancel any ongoing speech
    this.stopSpeaking();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = options.rate || this.rate;
    utterance.pitch = options.pitch || this.pitch;
    utterance.volume = options.volume || 1;

    // Select voice
    const voices = this.synthesis.getVoices();
    if (this.selectedVoice) {
      utterance.voice = this.selectedVoice;
    } else {
      // Try to find a good English voice
      const preferred = voices.find(v => v.name.includes('Google') && v.lang.startsWith('en'));
      const english = voices.find(v => v.lang.startsWith('en'));
      utterance.voice = preferred || english || voices[0];
    }

    utterance.onstart = () => {
      this.isSpeaking = true;
      this.emitState('speaking');
    };

    utterance.onend = () => {
      this.isSpeaking = false;
      this.emitState('idle');
    };

    utterance.onerror = () => {
      this.isSpeaking = false;
      this.emitState('idle');
    };

    this.synthesis.speak(utterance);
  }

  // Stop speaking
  stopSpeaking() {
    if (this.synthesis) {
      this.synthesis.cancel();
      this.isSpeaking = false;
    }
  }

  // Toggle speaking
  toggleSpeaking(text) {
    if (this.isSpeaking) {
      this.stopSpeaking();
    } else {
      this.speak(text);
    }
  }

  // Get available voices
  getVoices() {
    return this.synthesis ? this.synthesis.getVoices() : [];
  }

  // Get English voices
  getEnglishVoices() {
    return this.getVoices().filter(v => v.lang.startsWith('en'));
  }

  // Set voice
  setVoice(voiceName) {
    const voices = this.getVoices();
    this.selectedVoice = voices.find(v => v.name === voiceName) || null;
  }

  // Set rate (0.1 - 10)
  setRate(rate) {
    this.rate = Math.max(0.1, Math.min(10, rate));
  }

  // Set pitch (0 - 2)
  setPitch(pitch) {
    this.pitch = Math.max(0, Math.min(2, pitch));
  }

  // Get state
  getState() {
    return {
      isListening: this.isListening,
      isSpeaking: this.isSpeaking,
      isSupported: this.isSupported(),
    };
  }
}

// Singleton
export const voiceService = new VoiceService();
export default voiceService;
