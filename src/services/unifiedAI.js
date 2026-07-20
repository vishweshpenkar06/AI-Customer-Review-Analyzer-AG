// Unified AI Service - Auto-selects best available provider
// Supports: Gemini (Google), HuggingFace (free tier), Local fallback

import { HuggingFaceProvider, FREE_MODELS, TASK_MODELS } from './huggingface';

class UnifiedAI {
  constructor() {
    this.providers = {};
    this.activeProvider = null;
  }

  // Initialize with available API keys
  init(config = {}) {
    this.config = config;

    // HuggingFace (free tier)
    if (config.huggingfaceKey) {
      this.providers.huggingface = new HuggingFaceProvider(config.huggingfaceKey);
    }

    // Set active provider
    this.activeProvider = this.selectBestProvider();
    return this.activeProvider;
  }

  selectBestProvider() {
    // Priority: HuggingFace (free) > Gemini (if key available)
    if (this.providers.huggingface) return 'huggingface';
    return null;
  }

  // Get model for specific task
  getModelForTask(task) {
    const modelKey = TASK_MODELS[task] || 'llama-3.1';
    return FREE_MODELS[modelKey];
  }

  // Main chat completion
  async chat(task, messages, options = {}) {
    const provider = this.providers[this.activeProvider];
    if (!provider) {
      throw new Error('No AI provider configured. Add a HuggingFace API key in Settings.');
    }

    const model = this.getModelForTask(task);
    const systemPrompt = options.systemPrompt || this.getDefaultPrompt(task);

    return provider.chatCompletion(model.id, messages, {
      temperature: options.temperature || 0.7,
      maxTokens: options.maxTokens || model.maxTokens,
      systemPrompt,
    });
  }

  getDefaultPrompt(task) {
    const prompts = {
      sentiment: `You are an expert sentiment analyst. Analyze customer reviews and provide:
- sentimentScore: 0-100 (0=furious, 100=thrilled)
- sentimentLabel: "positive", "neutral", or "negative"
- themes: 1-3 specific topics
- emotions: 1-3 emotions
Return JSON only.`,

      briefing: `You are a brilliant Chief of Staff. Generate concise, actionable executive briefings.
Address the user directly. Be punchy and specific. Start with time of day greeting.`,

      drafting: `You are an expert customer success agent. Write professional, empathetic responses to reviews.
Keep under 3 sentences. If negative, apologize and offer resolution. If positive, express gratitude.`,

      chat: `You are the AI Oracle for ReviewIQ. Answer questions about customer reviews.
Be insightful, analytical, and professional. Base answers on provided context only.`,

      custom: `You are an expert business analyst. Analyze reviews using the provided template.
Return JSON with: summary, score (0-100), findings (array), recommendations (array).`,
    };
    return prompts[task] || prompts.chat;
  }

  // Check if AI is available
  isAvailable() {
    return this.activeProvider !== null;
  }

  // Get provider info
  getProviderInfo() {
    if (!this.activeProvider) return null;
    return {
      name: 'HuggingFace',
      model: this.getModelForTask('chat').name,
      tier: 'Free',
      limits: 'Generous free tier',
    };
  }
}

// Singleton
export const unifiedAI = new UnifiedAI();

// Legacy compatibility - wrap unifiedAI with same interface as geminiService
export async function analyzeReviewBatch(reviews, industry, onProgress) {
  const results = [];
  const BATCH_SIZE = 5;

  for (let i = 0; i < reviews.length; i += BATCH_SIZE) {
    const chunk = reviews.slice(i, i + BATCH_SIZE);

    try {
      const prompt = `Analyze these ${chunk.length} customer reviews for a ${industry} business.
Return JSON with "analyses" array containing: sentimentScore, sentimentLabel, themes, emotions for each.
Reviews: ${chunk.map((r, idx) => `[${idx}]: ${r.rawText || r}`).join('\n\n')}`;

      const response = await unifiedAI.chat('sentiment', [{ role: 'user', content: prompt }]);
      const parsed = cleanJSON(response);
      if (parsed.analyses) results.push(...parsed.analyses);
      else throw new Error('Invalid schema');
    } catch (e) {
      chunk.forEach(() => results.push({ sentimentScore: 50, sentimentLabel: 'neutral', themes: [], emotions: [] }));
    }

    if (onProgress) onProgress(Math.min(i + BATCH_SIZE, reviews.length), reviews.length);
  }
  return results;
}

export async function generateExecutiveBriefing(stats, reviewsData) {
  const context = `Stats: ${stats.total} reviews. Avg Score: ${stats.avgScore}/100. ${stats.negative} negative.
Top Themes: ${stats.topThemes?.map(t => t.name).join(', ')}.
Recent: ${reviewsData.slice(0, 5).map(r => `"${r.rawText || r}"`).join(' | ')}`;

  return unifiedAI.chat('briefing', [{
    role: 'user',
    content: `Generate a 2-3 sentence Daily Executive Briefing.\n${context}`
  }]);
}

export async function generateResponseDraft(reviewText, tone = 'Professional', businessName, industry) {
  return unifiedAI.chat('drafting', [{
    role: 'user',
    content: `Write a ${tone} response to this review for ${businessName} (${industry}). Under 3 sentences.
Review: "${reviewText}"`
  }]);
}

export async function chatWithDatabase(query, reviews, chatHistory) {
  const context = reviews.slice(-30).map(r => `Review: ${r.rawText || r}`).join('\n\n');
  const history = chatHistory.slice(-4).map(m => `${m.role.toUpperCase()}: ${m.text}`).join('\n');

  return unifiedAI.chat('chat', [{
    role: 'user',
    content: `Based on these reviews:\n${context}\n\nChat:\n${history}\n\nQuestion: ${query}`
  }]);
}

export async function analyzeWithTemplate(reviewText, template, industry) {
  const response = await unifiedAI.chat('custom', [{
    role: 'user',
    content: `Analyze this review for a ${industry} business using template: "${template}"
Review: "${reviewText}"
Return JSON with: summary, score, findings, recommendations`
  }]);
  return cleanJSON(response);
}

export async function testApiKey() {
  try {
    await unifiedAI.chat('chat', [{ role: 'user', content: 'Reply pong' }]);
    return true;
  } catch {
    return false;
  }
}

function cleanJSON(text) {
  const t = text.trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('No JSON found');
  return JSON.parse(t.substring(start, end + 1));
}

// Export for settings
export { FREE_MODELS, TASK_MODELS };
