// HuggingFace Inference Provider - proxied through backend to keep API key server-side
// Models: DeepSeek-R1, Llama-3.1, Mistral, Phi-3, Qwen2.5

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

export class HuggingFaceProvider {
  // ponytail: apiKey param kept for interface compat but ignored — key lives on server
  constructor() {}

  async chatCompletion(model, messages, options = {}) {
    const { temperature = 0.7, maxTokens = 1024, systemPrompt } = options;

    const token = localStorage.getItem('reviewiq_token');
    const res = await fetch(`${API_BASE}/huggingface/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: 'include',
      body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens, systemPrompt }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HuggingFace proxy error: ${res.status}`);
    }

    const data = await res.json();
    return data.content || '';
  }
}

// Available free models on HuggingFace
export const FREE_MODELS = {
  'deepseek-r1': {
    id: 'deepseek-ai/DeepSeek-R1',
    name: 'DeepSeek R1',
    description: 'Best reasoning model - excellent for complex analysis',
    maxTokens: 4096,
    strengths: ['reasoning', 'analysis', 'math', 'code'],
  },
  'llama-3.1': {
    id: 'meta-llama/Llama-3.1-8B-Instruct',
    name: 'Llama 3.1 8B',
    description: 'Fast and capable - great for general tasks',
    maxTokens: 2048,
    strengths: ['chat', 'summarization', 'general'],
  },
  'mistral': {
    id: 'mistralai/Mistral-7B-Instruct-v0.3',
    name: 'Mistral 7B',
    description: 'Creative and concise - good for drafting responses',
    maxTokens: 2048,
    strengths: ['creative', 'drafting', 'concise'],
  },
  'phi-3': {
    id: 'microsoft/Phi-3-mini-128k-instruct',
    name: 'Phi-3 Mini',
    description: 'Technical excellence - good for code and data',
    maxTokens: 2048,
    strengths: ['code', 'technical', 'data'],
  },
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
  sentiment: 'deepseek-r1',
  briefing: 'llama-3.1',
  drafting: 'mistral',
  chat: 'deepseek-r1',
  custom: 'llama-3.1',
};
