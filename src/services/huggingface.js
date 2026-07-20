// HuggingFace Inference Provider - Free tier with OpenAI-compatible API
// Models: DeepSeek-R1, Llama-3.1, Mistral, Phi-3, Qwen2.5

const HF_API_URL = 'https://router.huggingface.co/v1/chat/completions';

export class HuggingFaceProvider {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = HF_API_URL;
  }

  async chatCompletion(model, messages, options = {}) {
    const { temperature = 0.7, maxTokens = 1024, systemPrompt } = options;

    const fullMessages = systemPrompt
      ? [{ role: 'system', content: systemPrompt }, ...messages]
      : messages;

    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: fullMessages,
        temperature,
        max_tokens: maxTokens,
        stream: false,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error?.message || `HuggingFace API error: ${response.status}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  }
}

// Available free models on HuggingFace
export const FREE_MODELS = {
  // Best for reasoning and analysis
  'deepseek-r1': {
    id: 'deepseek-ai/DeepSeek-R1',
    name: 'DeepSeek R1',
    description: 'Best reasoning model - excellent for complex analysis',
    maxTokens: 4096,
    strengths: ['reasoning', 'analysis', 'math', 'code'],
  },
  // Best for general chat
  'llama-3.1': {
    id: 'meta-llama/Llama-3.1-8B-Instruct',
    name: 'Llama 3.1 8B',
    description: 'Fast and capable - great for general tasks',
    maxTokens: 2048,
    strengths: ['chat', 'summarization', 'general'],
  },
  // Best for creative writing
  'mistral': {
    id: 'mistralai/Mistral-7B-Instruct-v0.3',
    name: 'Mistral 7B',
    description: 'Creative and concise - good for drafting responses',
    maxTokens: 2048,
    strengths: ['creative', 'drafting', 'concise'],
  },
  // Best for code and technical
  'phi-3': {
    id: 'microsoft/Phi-3-mini-128k-instruct',
    name: 'Phi-3 Mini',
    description: 'Technical excellence - good for code and data',
    maxTokens: 2048,
    strengths: ['code', 'technical', 'data'],
  },
  // Best for multilingual
  'qwen2.5': {
    id: 'Qwen/Qwen2.5-7B-Instruct',
    name: 'Qwen 2.5 7B',
    description: 'Multilingual powerhouse - supports 29+ languages',
    maxTokens: 2048,
    strengths: ['multilingual', 'translation', 'general'],
  },
};

// Task-specific model recommendations
export const TASK_MODELS = {
  sentiment: 'deepseek-r1',      // Best at understanding nuance
  briefing: 'llama-3.1',        // Good at structured output
  drafting: 'mistral',           // Creative writing
  chat: 'deepseek-r1',          // Best reasoning for Q&A
  custom: 'llama-3.1',          // General purpose
};
