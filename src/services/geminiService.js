// ReviewIQ — Gemini AI Service
// All AI calls centralized here. Requires Gemini API key in localStorage.

const GEMINI_API_KEY_KEY = 'reviewiq_gemini_key';
const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';

const getApiKey = () => localStorage.getItem(GEMINI_API_KEY_KEY);

const callGemini = async (prompt, retries = 2) => {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('NO_API_KEY');

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(`${GEMINI_ENDPOINT}?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 2048,
          },
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (res.status === 429 && attempt < retries) {
          await new Promise(r => setTimeout(r, 1500 * (attempt + 1)));
          continue;
        }
        throw new Error(err?.error?.message || `API Error: ${res.status}`);
      }

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return text;
    } catch (e) {
      if (attempt === retries) throw e;
      await new Promise(r => setTimeout(r, 1000));
    }
  }
};

const parseJSON = (text) => {
  // Strip markdown code fences if present
  const cleaned = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  try { return JSON.parse(cleaned); } catch {
    // Try to extract first JSON object/array
    const match = cleaned.match(/[\[{][\s\S]*[\]}]/);
    if (match) return JSON.parse(match[0]);
    throw new Error('Failed to parse AI response as JSON');
  }
};

/** Analyze a single review */
export const analyzeReview = async (reviewText, industry = 'General') => {
  const prompt = `You are an expert customer review analyst for a ${industry} business.

Analyze this customer review and return ONLY a valid JSON object (no markdown, no explanation):

Review: "${reviewText.substring(0, 1000)}"

Return this exact JSON structure:
{
  "sentimentLabel": "positive" | "neutral" | "negative",
  "sentimentScore": <number 0-100, where 0=very negative, 50=neutral, 100=very positive>,
  "themes": [<array of 2-5 specific topic strings like "food quality", "staff friendliness", "wait time", "cleanliness", "value for money">],
  "emotions": [<array of 1-3 emotion strings like "satisfied", "frustrated", "delighted", "disappointed", "impressed", "confused">],
  "keyPhrases": [<array of 2-4 exact memorable phrases or quotes from the review>]
}`;

  const text = await callGemini(prompt);
  return parseJSON(text);
};

/** Batch analyze multiple reviews efficiently */
export const analyzeReviewBatch = async (reviews, industry = 'General', onProgress) => {
  const results = [];

  // Process in groups of 5 to avoid hitting limits
  const batchSize = 5;
  for (let i = 0; i < reviews.length; i += batchSize) {
    const batch = reviews.slice(i, i + batchSize);

    const prompt = `You are a customer review analyst for a ${industry} business.

Analyze these ${batch.length} customer reviews and return ONLY a valid JSON array (no markdown):

${batch.map((r, idx) => `Review ${idx + 1}: "${(r.rawText || '').substring(0, 500)}"`).join('\n\n')}

Return a JSON array with exactly ${batch.length} objects, one per review in order:
[
  {
    "sentimentLabel": "positive" | "neutral" | "negative",
    "sentimentScore": <0-100>,
    "themes": [<2-5 topic strings>],
    "emotions": [<1-3 emotion strings>],
    "keyPhrases": [<2-4 exact phrases from review>]
  }
]`;

    try {
      const text = await callGemini(prompt);
      const parsed = parseJSON(text);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      results.push(...arr.slice(0, batch.length));
    } catch {
      // Fallback: add placeholder analyses for failed batch
      batch.forEach(() => results.push({
        sentimentLabel: 'neutral', sentimentScore: 50,
        themes: [], emotions: [], keyPhrases: [],
      }));
    }

    if (onProgress) onProgress(Math.min(i + batchSize, reviews.length), reviews.length);
    if (i + batchSize < reviews.length) await new Promise(r => setTimeout(r, 500));
  }

  return results;
};

/** Generate AI response for a review */
export const generateResponse = async (reviewText, tone = 'Professional', businessName = 'our business', industry = 'General') => {
  const toneInstructions = {
    Professional: 'formal, composed, solution-focused',
    Friendly: 'warm, conversational, genuine, personable',
    Apologetic: 'empathetic, sincere apology-focused, solution-oriented',
    Grateful: 'thankful, appreciative, enthusiastic, positive',
  };

  const prompt = `You are the owner/manager of ${businessName}, a ${industry} business.

Write a response to this customer review. Tone: ${tone} (${toneInstructions[tone] || 'professional'}).

Review: "${reviewText.substring(0, 800)}"

Rules:
- Keep it 2-4 sentences (50-100 words max)
- Be specific to the review content
- End with an invitation to return or contact
- Do NOT use generic template phrases like "We appreciate your feedback"
- Sound like a real human business owner, not a bot

Return ONLY the response text, no JSON, no quotes, no explanation.`;

  const text = await callGemini(prompt);
  return text.trim().replace(/^["']|["']$/g, '');
};

/** Generate batch insights report */
export const generateBatchReport = async (analyses, reviews, industry = 'General') => {
  const pos = analyses.filter(a => a.sentimentLabel === 'positive').length;
  const neg = analyses.filter(a => a.sentimentLabel === 'negative').length;
  const allThemes = analyses.flatMap(a => a.themes || []);
  const themeFreq = allThemes.reduce((acc, t) => { acc[t] = (acc[t]||0)+1; return acc; }, {});
  const topThemes = Object.entries(themeFreq).sort((a,b) => b[1]-a[1]).slice(0,5).map(([t]) => t);
  const samplePositive = reviews.filter((_, i) => analyses[i]?.sentimentLabel === 'positive').slice(0,3).map(r => r.rawText?.substring(0,200));
  const sampleNegative = reviews.filter((_, i) => analyses[i]?.sentimentLabel === 'negative').slice(0,3).map(r => r.rawText?.substring(0,200));

  const prompt = `You are a business intelligence analyst. Based on this review data for a ${industry} business, provide insights.

Data:
- Total reviews: ${analyses.length}
- Positive: ${pos} (${Math.round(pos/analyses.length*100)}%)
- Negative: ${neg} (${Math.round(neg/analyses.length*100)}%)
- Top topics mentioned: ${topThemes.join(', ')}
- Sample positive reviews: ${samplePositive.join(' | ')}
- Sample negative reviews: ${sampleNegative.join(' | ')}

Return ONLY valid JSON (no markdown):
{
  "strengths": [<3-5 specific strength strings based on what customers love>],
  "weaknesses": [<3-5 specific weakness strings based on what customers complain about>],
  "summary": "<2-3 sentence business intelligence summary paragraph>",
  "alertMessage": "<null OR a brief alert string if negative trend is alarming, e.g. 'Warning: 40%+ negative reviews — immediate action recommended'>"
}`;

  const text = await callGemini(prompt);
  return parseJSON(text);
};

export const saveApiKey = (key) => localStorage.setItem(GEMINI_API_KEY_KEY, key.trim());
export const getStoredApiKey = () => localStorage.getItem(GEMINI_API_KEY_KEY) || '';
export const hasApiKey = () => !!getApiKey();

/** Test the API key with a simple call */
export const testApiKey = async () => {
  const text = await callGemini('Reply with exactly: {"status":"ok"}');
  const parsed = parseJSON(text);
  return parsed?.status === 'ok';
};
