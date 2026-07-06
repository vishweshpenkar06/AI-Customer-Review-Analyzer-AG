import { Router } from 'express';
import { authenticate } from './auth.js';

const router = Router();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';

// Rate limiting for Gemini calls
const callQueue = [];
let processing = false;

async function callGemini(prompt, systemInstruction = null) {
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
function cleanJSON(text) {
  const t = text.trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('No JSON found');
  return JSON.parse(t.substring(start, end + 1));
}

// Agent 1: Batch Analysis
router.post('/analyze', authenticate, async (req, res) => {
  try {
    const { reviews, industry } = req.body;
    if (!Array.isArray(reviews) || reviews.length === 0) {
      return res.status(400).json({ error: 'Reviews array required' });
    }

    const prompt = `
    Analyze these ${reviews.length} customer reviews for a ${industry || 'general'} business.
    Return STRICTLY a JSON object with a key "analyses" containing an array of objects.
    For each review, provide:
    - sentimentScore: number 0-100
    - sentimentLabel: "positive", "neutral", or "negative"
    - themes: array of 1-3 specific topics
    - emotions: array of 1-3 emotions

    Reviews:
    ${reviews.map((r, i) => `[REVIEW ${i}]: ${r.rawText || r}`).join('\n\n')}
    `;

    const rawRes = await callGemini(prompt, "You are an expert data analyst. Return JSON only.");
    const parsed = cleanJSON(rawRes);
    
    res.json({ analyses: parsed.analyses || [] });
  } catch (err) {
    console.error('Analyze error:', err);
    res.status(500).json({ error: 'Analysis failed: ' + err.message });
  }
});

// Agent 2: Executive Briefing
router.post('/briefing', authenticate, async (req, res) => {
  try {
    const { stats, recentReviews } = req.body;

    const prompt = `
    Generate a 2-3 sentence "Daily Executive Briefing" for a business owner.
    Be concise, punchy, and actionable.
    Start with "Good morning/afternoon/evening,". State overall health. Highlight one warning or praise. Suggest one action.

    Stats: ${stats.total} reviews. Avg Score: ${stats.avgScore}/100. ${stats.negative} negative.
    Top Themes: ${stats.topThemes?.map(t => t.name).join(', ')}.
    Recent: ${recentReviews?.slice(0, 3).map(r => `"${r}"`).join(' | ')}
    `;

    const text = await callGemini(prompt, "You are a brilliant C-suite Chief of Staff.");
    res.json({ briefing: text.trim() });
  } catch (err) {
    res.status(500).json({ error: 'Briefing failed' });
  }
});

// Agent 3: Response Drafter
router.post('/draft', authenticate, async (req, res) => {
  try {
    const { reviewText, tone, businessName, industry } = req.body;

    const prompt = `
    Write a ${tone || 'Professional'} response to this customer review for ${businessName || 'the business'}.
    Keep it under 3 sentences. If bad, apologize and offer to make it right. If good, express gratitude.

    Review: "${reviewText}"
    `;

    const text = await callGemini(prompt, "You are an expert customer success communication agent.");
    res.json({ draft: text.trim() });
  } catch (err) {
    res.status(500).json({ error: 'Drafting failed' });
  }
});

// Agent 4: Oracle Chat
router.post('/chat', authenticate, async (req, res) => {
  try {
    const { query, reviews, chatHistory } = req.body;

    const contextData = (reviews || []).slice(-30).map(r => `Review: ${r.rawText || r}`).join('\n\n');
    const historyStr = (chatHistory || []).slice(-4).map(m => `${m.role.toUpperCase()}: ${m.text}`).join('\n');

    const prompt = `
    You are the AI Oracle for ReviewIQ. Answer based ONLY on the provided reviews.
    Be insightful, analytical, and professional.

    Context Reviews:
    ${contextData}

    Recent Chat:
    ${historyStr}

    User Query: ${query}
    `;

    const res_text = await callGemini(prompt, "You are a brilliant data analyst specializing in customer feedback.");
    res.json({ response: res_text.trim() });
  } catch (err) {
    res.status(500).json({ error: 'Oracle unavailable: ' + err.message });
  }
});

// Agent 5: Custom Analysis
router.post('/custom', authenticate, async (req, res) => {
  try {
    const { reviewText, template, industry } = req.body;

    const prompt = `
    Analyze this review for a ${industry || 'general'} business using this template:
    "${template}"

    Review: "${reviewText}"

    Return JSON with: summary, score (0-100), findings (array), recommendations (array)
    `;

    const rawRes = await callGemini(prompt, "You are an expert business analyst. Return JSON only.");
    const parsed = cleanJSON(rawRes);
    res.json({ result: parsed });
  } catch (err) {
    res.status(500).json({ error: 'Custom analysis failed' });
  }
});

// Test API key
router.post('/test-key', authenticate, async (req, res) => {
  try {
    await callGemini("Reply 'pong' if you hear me.");
    res.json({ valid: true });
  } catch (err) {
    res.json({ valid: false, error: err.message });
  }
});

export default router;
