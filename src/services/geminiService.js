// V4 Enterprise AI Service (Multi-Agent Architecture with Resilience)

// --- API Key Management ---
export const getStoredApiKey = () => localStorage.getItem('gemini_api_key') || '';
export const saveApiKey = (key) => localStorage.setItem('gemini_api_key', key);
export const hasApiKey = () => !!getStoredApiKey();

// --- Token Usage Tracking ---
const USAGE_KEY = 'reviewiq_token_usage';
const getUsage = () => {
  try { return JSON.parse(localStorage.getItem(USAGE_KEY)) || { totalTokens: 0, calls: 0, lastCall: null }; }
  catch { return { totalTokens: 0, calls: 0, lastCall: null }; }
};
const trackUsage = (tokens = 0) => {
  const usage = getUsage();
  usage.totalTokens += tokens;
  usage.calls++;
  usage.lastCall = Date.now();
  localStorage.setItem(USAGE_KEY, JSON.stringify(usage));
};
export const getTokenUsage = () => getUsage();

// --- Response Cache ---
const CACHE_KEY = 'reviewiq_response_cache';
const getCache = () => {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; }
  catch { return {}; }
};
const setCache = (key, value) => {
  const cache = getCache();
  // Keep max 100 entries, evict oldest
  const keys = Object.keys(cache);
  if (keys.length > 100) {
    const oldest = keys.sort((a, b) => (cache[a].ts || 0) - (cache[b].ts || 0))[0];
    delete cache[oldest];
  }
  cache[key] = { value, ts: Date.now() };
  localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
};
const getCacheKey = (prompt, system) => {
  const str = (prompt + (system || '')).substring(0, 500);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const chr = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0;
  }
  return `cache_${Math.abs(hash).toString(36)}`;
};

// --- JSON Extraction ---
const cleanJSON = (text) => {
  const t = text.trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('No JSON object found in response');
  return JSON.parse(t.substring(start, end + 1));
};

// --- Core Gemini Call with Retry ---
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const callGemini = async (prompt, systemInstruction = null, { retries = 3, useCache = false } = {}) => {
  const apiKey = getStoredApiKey();
  if (!apiKey) throw new Error('NO_API_KEY');

  // Check cache for non-mutating queries
  if (useCache) {
    const cacheKey = getCacheKey(prompt, systemInstruction);
    const cached = getCache()[cacheKey];
    if (cached && (Date.now() - cached.ts) < 3600000) { // 1 hour TTL
      return cached.value;
    }
  }

  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.2 },
  };

  if (systemInstruction) {
    payload.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  let lastError;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );

      if (res.status === 429) {
        // Rate limited - back off
        const waitTime = Math.pow(2, attempt) * 2000;
        await sleep(waitTime);
        continue;
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error?.message || `Gemini API error: ${res.status}`);
      }

      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

      // Track token usage if available
      const usageMetadata = data.usageMetadata;
      if (usageMetadata) {
        trackUsage(usageMetadata.totalTokenCount || 0);
      } else {
        trackUsage(Math.ceil(text.length / 4)); // rough estimate
      }

      // Cache the result
      if (useCache) {
        setCache(getCacheKey(prompt, systemInstruction), text);
      }

      return text;
    } catch (err) {
      lastError = err;
      if (err.message === 'NO_API_KEY') throw err;
      if (attempt < retries - 1) {
        await sleep(Math.pow(2, attempt) * 1000);
      }
    }
  }

  throw lastError || new Error('Gemini API failed after retries');
};

// -------------------------------------------------------------
// AGENT 1: The Analyst (Batch Ingestion & Tagging)
// -------------------------------------------------------------
export async function analyzeReviewBatch(reviews, industry, onProgress) {
  const results = [];
  const BATCH_SIZE = 5;

  for (let i = 0; i < reviews.length; i += BATCH_SIZE) {
    const chunk = reviews.slice(i, i + BATCH_SIZE);

    const prompt = `
    Analyze these ${chunk.length} customer reviews for a ${industry} business.
    Return STRICTLY a JSON object with a key "analyses" containing an array of objects precisely matching the input order.
    For each review, provide:
    - sentimentScore: number 0-100 (0=furious, 100=thrilled)
    - sentimentLabel: "positive", "neutral", or "negative"
    - themes: array of 1-3 specific topics (e.g., ["Wait Time", "Food Quality"])
    - emotions: array of 1-3 emotions (e.g., ["Frustrated", "Disappointed"])

    Reviews to analyze:
    ${chunk.map((r, idx) => `[REVIEW ${idx}]: ${r.rawText}`).join('\n\n')}
    `;

    try {
      const rawRes = await callGemini(prompt, "You are an expert, objective data analyst AI. Return perfectly formatted JSON only.");
      const parsed = cleanJSON(rawRes);
      if (parsed.analyses && Array.isArray(parsed.analyses)) {
        results.push(...parsed.analyses);
      } else {
        throw new Error("Invalid schema");
      }
    } catch (e) {
      console.warn(`Chunk ${i} failed, falling back to neutral.`, e);
      chunk.forEach(() => results.push({ sentimentScore: 50, sentimentLabel: 'neutral', themes: [], emotions: [] }));
    }

    if (onProgress) onProgress(Math.min(i + BATCH_SIZE, reviews.length), reviews.length);
    if (i + BATCH_SIZE < reviews.length) await sleep(1000);
  }
  return results;
}

// -------------------------------------------------------------
// AGENT 2: The Executive Recon (Daily Briefings)
// -------------------------------------------------------------
export async function generateExecutiveBriefing(stats, reviewsData) {
  if (!hasApiKey()) return "Please enter your API Key in Settings to enable the Executive Recon Agent.";

  const context = `
  Stats: ${stats.total} total reviews. Avg Score: ${stats.avgScore}/100. ${stats.negative} negative reviews.
  Top Themes: ${stats.topThemes.map(t => t.name).join(', ')}.
  Sample recent reviews: ${reviewsData.slice(0, 5).map(r => `"${r.rawText}"`).join(' | ')}
  `;

  const prompt = `
  Analyze this review context and generate a 2-3 sentence "Daily Executive Briefing".
  Address the user directly. Be concise, punchy, and highly actionable.
  Format: Start with "Good morning/afternoon/evening," (pick one). State the overall health. Highlight one specific warning or praise based on the themes or samples. Suggest one immediate action. Do not use markdown bolding.

  Data: ${context}
  `;

  try {
    const text = await callGemini(prompt, "You are a highly paid, brilliant C-suite Chief of Staff. You deliver precise intelligence briefings.");
    return text.trim();
  } catch (e) {
    return "Executive Briefing unavailable. System analyzing data...";
  }
}

// -------------------------------------------------------------
// AGENT 3: The Drafter (Auto-Responder Queue)
// -------------------------------------------------------------
export async function generateResponseDraft(reviewText, tone = 'Professional', businessName, industry) {
  const prompt = `
  Write a ${tone} response to this customer review for ${businessName} (a ${industry} business).
  Keep it under 3 sentences. If the review is bad, apologize and offer to make it right. If good, express deep gratitude. Do not include placeholders like "[Your Name]".

  Review: "${reviewText}"
  `;
  try {
    const text = await callGemini(prompt, "You are an expert customer success communication agent.");
    return text.trim();
  } catch (err) {
    throw new Error("Drafting failed.");
  }
}

// -------------------------------------------------------------
// AGENT 4: The Database Oracle (RAG Chat)
// -------------------------------------------------------------
export async function chatWithDatabase(query, reviews, chatHistory) {
  const contextData = reviews.slice(-30).map(r => `Review: ${r.rawText}`).join('\n\n');
  const historyStr = chatHistory.slice(-4).map(m => `${m.role.toUpperCase()}: ${m.text}`).join('\n');

  const prompt = `
  You are the AI Oracle for the ReviewIQ platform. You are answering a business owner's question about their customer reviews.
  Answer the user's query based ONLY on the provided context reviews. Be insightful, analytical, and professional.

  Context Reviews (Max 30 recent):
  ${contextData}

  Recent Chat History:
  ${historyStr}

  User Query: ${query}
  `;

  try {
    const res = await callGemini(prompt, "You are a brilliant data analyst specializing in customer feedback.");
    return res.trim();
  } catch (e) {
    throw new Error('Oracle unavailable right now: ' + e.message);
  }
}

// -------------------------------------------------------------
// AGENT 5: Custom Analysis Templates
// -------------------------------------------------------------
export async function analyzeWithTemplate(reviewText, template, industry) {
  const prompt = `
  Analyze this customer review for a ${industry} business using the following analysis template:

  Template: "${template}"

  Review: "${reviewText}"

  Return a JSON object with:
  - summary: a 1-2 sentence summary of findings
  - score: number 0-100 (how well the review aligns with the template criteria)
  - findings: array of 2-4 specific findings
  - recommendations: array of 1-2 actionable recommendations
  `;

  try {
    const rawRes = await callGemini(
      prompt,
      "You are an expert business analyst. Return perfectly formatted JSON only.",
      { useCache: true }
    );
    return cleanJSON(rawRes);
  } catch (e) {
    throw new Error('Custom analysis failed: ' + e.message);
  }
}

// -------------------------------------------------------------
// General Utilities
// -------------------------------------------------------------
export async function testApiKey() {
  await callGemini("Reply 'pong' if you hear me.");
}

export const generateResponse = generateResponseDraft;
