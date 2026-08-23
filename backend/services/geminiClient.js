const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';

// Free fallback chain: Gemini → Groq (llama-3.3-70b, generous free tier) → caller handles errors
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

async function callGroq(prompt, systemInstruction) {
  const messages = systemInstruction
    ? [{ role: 'system', content: systemInstruction }, { role: 'user', content: prompt }]
    : [{ role: 'user', content: prompt }];

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${GROQ_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model: GROQ_MODEL, messages, temperature: 0.2 }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Groq API error: ${res.status}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

export async function callGemini(prompt, systemInstruction = null) {
  if (!GEMINI_API_KEY && !GROQ_API_KEY) {
    throw new Error('No AI provider configured — set GEMINI_API_KEY or GROQ_API_KEY');
  }

  let lastError;
  if (GEMINI_API_KEY) {
    try {
      return await callGeminiDirect(prompt, systemInstruction);
    } catch (err) {
      lastError = err;
      console.warn(JSON.stringify({ timestamp: new Date().toISOString(), level: 'warn', message: 'Gemini failed, trying Groq', error: err.message }));
    }
  }
  if (GROQ_API_KEY) {
    try {
      return await callGroq(prompt, systemInstruction);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('All AI providers failed');
}

async function callGeminiDirect(prompt, systemInstruction = null) {
  if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY not configured');

  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.2 },
  };

  if (systemInstruction) {
    payload.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  const res = await fetch(`${GEMINI_BASE_URL}?key=${GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Gemini API error: ${res.status}`);
  }

  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

// Clean JSON from response
export function cleanJSON(text) {
  const t = text.trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('No JSON found');
  return JSON.parse(t.substring(start, end + 1));
}
