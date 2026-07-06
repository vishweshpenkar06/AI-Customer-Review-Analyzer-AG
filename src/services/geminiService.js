// V5 Enterprise AI Service — Backend Proxied
// All Gemini calls now go through /api/gemini/* backend endpoints

import { geminiAPI } from './api';

// --- Token Usage Tracking (now server-side, but keep frontend display) ---
const USAGE_KEY = 'reviewiq_token_usage';
const getUsage = () => {
  try { return JSON.parse(localStorage.getItem(USAGE_KEY)) || { totalTokens: 0, calls: 0, lastCall: null }; }
  catch { return { totalTokens: 0, calls: 0, lastCall: null }; }
};
export const getTokenUsage = () => getUsage();

// API key management is now server-side only
export const hasApiKey = () => true; // Always true when using backend proxy
export const getStoredApiKey = () => '';
export const saveApiKey = (key) => {
  // No-op on frontend — key is set via backend .env
  console.warn('API key is now managed server-side via GEMINI_API_KEY env var');
};

// -------------------------------------------------------------
// AGENT 1: The Analyst (Batch Ingestion & Tagging)
// -------------------------------------------------------------
export async function analyzeReviewBatch(reviews, industry, onProgress) {
  const results = [];
  const BATCH_SIZE = 5;

  for (let i = 0; i < reviews.length; i += BATCH_SIZE) {
    const chunk = reviews.slice(i, i + BATCH_SIZE);

    try {
      const { analyses } = await geminiAPI.analyze(
        chunk.map(r => ({ rawText: r.rawText })),
        industry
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

// -------------------------------------------------------------
// AGENT 2: The Executive Recon (Daily Briefings)
// -------------------------------------------------------------
export async function generateExecutiveBriefing(stats, reviewsData) {
  try {
    const { briefing } = await geminiAPI.briefing(
      stats,
      reviewsData.slice(0, 5).map(r => r.rawText || r)
    );
    return briefing;
  } catch (e) {
    return "Executive Briefing unavailable. System analyzing data...";
  }
}

// -------------------------------------------------------------
// AGENT 3: The Drafter (Auto-Responder Queue)
// -------------------------------------------------------------
export async function generateResponseDraft(reviewText, tone = 'Professional', businessName, industry) {
  try {
    const { draft } = await geminiAPI.draft({
      reviewText,
      tone,
      businessName,
      industry
    });
    return draft;
  } catch (err) {
    throw new Error("Drafting failed.");
  }
}

// -------------------------------------------------------------
// AGENT 4: The Database Oracle (RAG Chat)
// -------------------------------------------------------------
export async function chatWithDatabase(query, reviews, chatHistory) {
  try {
    const { response } = await geminiAPI.chat({
      query,
      reviews: reviews.slice(-30).map(r => ({ rawText: r.rawText || r })),
      chatHistory: chatHistory.slice(-4)
    });
    return response;
  } catch (e) {
    throw new Error('Oracle unavailable right now: ' + e.message);
  }
}

// -------------------------------------------------------------
// AGENT 5: Custom Analysis Templates
// -------------------------------------------------------------
export async function analyzeWithTemplate(reviewText, template, industry) {
  try {
    const { result } = await geminiAPI.custom({
      reviewText,
      template,
      industry
    });
    return result;
  } catch (e) {
    throw new Error('Custom analysis failed: ' + e.message);
  }
}

// -------------------------------------------------------------
// General Utilities
// -------------------------------------------------------------
export async function testApiKey() {
  try {
    const { valid } = await geminiAPI.testKey();
    return valid;
  } catch {
    return false;
  }
}

export const generateResponse = generateResponseDraft;
