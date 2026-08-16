// V6 Enterprise AI Service — Multi-Provider with Auto-Fallback
// Primary: Backend proxy (Gemini via server)
// Fallback: HuggingFace free tier (proxied through backend)
// Last resort: Neutral fallback

import { geminiAPI } from './api';
import { unifiedAI, FREE_MODELS } from './unifiedAI';

let huggingfaceAvailable = false;

// Check if HuggingFace is configured server-side
async function checkHuggingFace() {
  try {
    await unifiedAI.chat('chat', [{ role: 'user', content: 'ping' }]);
    huggingfaceAvailable = true;
  } catch {
    huggingfaceAvailable = false;
  }
}

// --- Token Usage Tracking ---
const USAGE_KEY = 'reviewiq_token_usage';
const getUsage = () => {
  try { return JSON.parse(localStorage.getItem(USAGE_KEY)) || { totalTokens: 0, calls: 0, lastCall: null }; }
  catch { return { totalTokens: 0, calls: 0, lastCall: null }; }
};
export const getTokenUsage = () => getUsage();

// API key management — ponytail: HuggingFace key is server-side only now
export const hasApiKey = () => true;
export const getStoredApiKey = () => '';
export const saveApiKey = () => {}; // no-op — key lives in server env

// Get active provider info
export function getActiveProvider() {
  if (huggingfaceAvailable) {
    return unifiedAI.getProviderInfo() || { name: 'HuggingFace', model: 'Free Tier', tier: 'Free' };
  }
  return { name: 'Backend Proxy', model: 'Gemini 1.5 Flash', tier: 'Server' };
}

// Try backend first, fallback to HuggingFace
async function withFallback(task, backendCall, fallbackCall) {
  try {
    return await backendCall();
  } catch (backendError) {
    console.warn(`Backend failed, trying HuggingFace:`, backendError.message);
    if (huggingfaceAvailable) {
      try {
        return await fallbackCall();
      } catch (hfError) {
        console.error('HuggingFace also failed:', hfError.message);
      }
    }
    throw backendError;
  }
}

// AGENT 1: The Analyst (Batch Ingestion & Tagging)
export async function analyzeReviewBatch(reviews, industry, onProgress) {
  const results = [];
  const BATCH_SIZE = 5;

  for (let i = 0; i < reviews.length; i += BATCH_SIZE) {
    const chunk = reviews.slice(i, i + BATCH_SIZE);

    try {
      const { analyses } = await withFallback(
        'sentiment',
        () => geminiAPI.analyze(chunk.map(r => ({ rawText: r.rawText })), industry),
        () => unifiedAI.chat('sentiment', [{
          role: 'user',
          content: `Analyze these ${chunk.length} reviews for a ${industry} business. Return JSON with "analyses" array: sentimentScore (0-100), sentimentLabel, themes, emotions for each. Reviews: ${chunk.map((r, idx) => `[${idx}]: ${r.rawText || r}`).join('\n\n')}`
        }]).then(r => JSON.parse(r.match(/\{[\s\S]*\}/)?.[0] || '{}'))
      );
      if (analyses && Array.isArray(analyses)) {
        results.push(...analyses);
      } else {
        throw new Error("Invalid schema");
      }
    } catch (e) {
      console.warn(`Chunk ${i} failed, falling back to neutral.`, e);
      chunk.forEach(() => results.push({ sentimentScore: 50, sentimentLabel: 'neutral', themes: [], emotions: [] }));
    }

    if (onProgress) onProgress(Math.min(i + BATCH_SIZE, reviews.length), reviews.length);
  }
  return results;
}

// AGENT 2: The Executive Recon (Daily Briefings)
export async function generateExecutiveBriefing(stats, reviewsData) {
  return withFallback(
    'briefing',
    async () => {
      const { briefing } = await geminiAPI.briefing(stats, reviewsData.slice(0, 5).map(r => r.rawText || r));
      return briefing;
    },
    () => unifiedAI.chat('briefing', [{
      role: 'user',
      content: `Generate a 2-3 sentence Daily Executive Briefing. Stats: ${stats.total} reviews, avg ${stats.avgScore}/100, ${stats.negative} negative. Themes: ${stats.topThemes?.map(t => t.name).join(', ')}.`
    }])
  ).catch(() => "Executive Briefing unavailable. System analyzing data...");
}

// AGENT 3: The Drafter (Auto-Responder Queue)
export async function generateResponseDraft(reviewText, tone = 'Professional', businessName, industry) {
  return withFallback(
    'drafting',
    async () => {
      const { draft } = await geminiAPI.draft({ reviewText, tone, businessName, industry });
      return draft;
    },
    () => unifiedAI.chat('drafting', [{
      role: 'user',
      content: `Write a ${tone} response to this review for ${businessName} (${industry}). Under 3 sentences. Review: "${reviewText}"`
    }])
  );
}

// AGENT 4: The Database Oracle (RAG Chat)
export async function chatWithDatabase(query, reviews, chatHistory) {
  return withFallback(
    'chat',
    async () => {
      const { response } = await geminiAPI.chat({
        query,
        reviews: reviews.slice(-30).map(r => ({ rawText: r.rawText || r })),
        chatHistory: chatHistory.slice(-4)
      });
      return response;
    },
    () => {
      const context = reviews.slice(-30).map(r => `Review: ${r.rawText || r}`).join('\n\n');
      const history = chatHistory.slice(-4).map(m => `${m.role.toUpperCase()}: ${m.text}`).join('\n');
      return unifiedAI.chat('chat', [{
        role: 'user',
        content: `Based on these reviews:\n${context}\n\nChat:\n${history}\n\nQuestion: ${query}`
      }]);
    }
  );
}

// AGENT 5: Custom Analysis Templates
export async function analyzeWithTemplate(reviewText, template, industry) {
  return withFallback(
    'custom',
    async () => {
      const { result } = await geminiAPI.custom({ reviewText, template, industry });
      return result;
    },
    async () => {
      const response = await unifiedAI.chat('custom', [{
        role: 'user',
        content: `Analyze this review for a ${industry} business using template: "${template}"\nReview: "${reviewText}"\nReturn JSON with: summary, score (0-100), findings (array), recommendations (array)`
      }]);
      const match = response.match(/\{[\s\S]*\}/);
      return match ? JSON.parse(match[0]) : {};
    }
  );
}

// General Utilities
export async function testApiKey() {
  // Test HuggingFace (proxied through backend)
  try {
    await unifiedAI.chat('chat', [{ role: 'user', content: 'Reply pong' }]);
    huggingfaceAvailable = true;
    return true;
  } catch { /* not configured or failed */ }

  // Test backend Gemini proxy
  try {
    const { valid } = await geminiAPI.testKey();
    return valid;
  } catch {
    return false;
  }
}

export const generateResponse = generateResponseDraft;

export { FREE_MODELS };
