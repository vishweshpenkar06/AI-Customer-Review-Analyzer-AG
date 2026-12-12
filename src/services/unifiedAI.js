// Unified AI Service - Auto-selects best available provider
// Supports: Gemini (Google), HuggingFace (free tier), Local fallback

import { HuggingFaceProvider, FREE_MODELS, TASK_MODELS } from './huggingface';

class UnifiedAI {
  constructor() {
    // ponytail: HuggingFace is proxied server-side (no key/init needed) — the old
    // init()-gated setup was never called, so every fallback call threw
    this.providers = { huggingface: new HuggingFaceProvider() };
    this.activeProvider = 'huggingface';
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

// Export for settings
export { FREE_MODELS, TASK_MODELS };
