import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock the API module
vi.mock('../../services/api', () => ({
  geminiAPI: {
    analyze: vi.fn(),
    briefing: vi.fn(),
    draft: vi.fn(),
    chat: vi.fn(),
    custom: vi.fn(),
    testKey: vi.fn(),
  },
}));

// Mock the unifiedAI module - prevent fallback attempts
vi.mock('../../services/unifiedAI', () => ({
  unifiedAI: {
    init: vi.fn(),
    chat: vi.fn().mockRejectedValue(new Error('No provider')),
    isAvailable: vi.fn().mockReturnValue(false),
    getProviderInfo: vi.fn(),
  },
  FREE_MODELS: {
    'deepseek-r1': { id: 'deepseek-ai/DeepSeek-R1', name: 'DeepSeek R1' },
  },
  TASK_MODELS: {
    sentiment: 'deepseek-r1',
    chat: 'deepseek-r1',
  },
}));

// ponytail: saveApiKey test sets huggingfaceConfigured=true via module-level var.
// Reset modules per test to prevent state leaking between tests.
let geminiService, apiModule, unifiedModule;

async function loadModule() {
  vi.resetModules();
  // Re-register mocks after resetModules
  vi.doMock('../../services/api', () => ({
    geminiAPI: {
      analyze: vi.fn(),
      briefing: vi.fn(),
      draft: vi.fn(),
      chat: vi.fn(),
      custom: vi.fn(),
      testKey: vi.fn(),
    },
  }));
  vi.doMock('../../services/unifiedAI', () => ({
    unifiedAI: {
      init: vi.fn(),
      chat: vi.fn().mockRejectedValue(new Error('No provider')),
      isAvailable: vi.fn().mockReturnValue(false),
      getProviderInfo: vi.fn(),
    },
    FREE_MODELS: {
      'deepseek-r1': { id: 'deepseek-ai/DeepSeek-R1', name: 'DeepSeek R1' },
    },
    TASK_MODELS: {
      sentiment: 'deepseek-r1',
      chat: 'deepseek-r1',
    },
  }));
  geminiService = await import('../../services/geminiService');
  apiModule = await import('../../services/api');
  unifiedModule = await import('../../services/unifiedAI');
}

describe('geminiService', () => {
  beforeEach(async () => {
    localStorage.clear();
    await loadModule();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('API Key Management', () => {
    it('hasApiKey always returns true', () => {
      expect(geminiService.hasApiKey()).toBe(true);
    });

    it('getStoredApiKey returns stored key or empty', () => {
      expect(geminiService.getStoredApiKey()).toBe('');
      localStorage.setItem('hf_api_key', 'test-key');
      expect(geminiService.getStoredApiKey()).toBe('test-key');
    });

    it('saveApiKey stores key and inits HuggingFace', () => {
      geminiService.saveApiKey('hf_test_key');
      expect(unifiedModule.unifiedAI.init).toHaveBeenCalled();
    });
  });

  describe('getActiveProvider', () => {
    it('returns provider info', () => {
      const info = geminiService.getActiveProvider();
      expect(info).toHaveProperty('name');
      expect(info).toHaveProperty('model');
    });
  });

  describe('analyzeReviewBatch', () => {
    it('processes reviews via backend proxy', async () => {
      apiModule.geminiAPI.analyze.mockResolvedValue({
        analyses: [
          { sentimentScore: 80, sentimentLabel: 'positive', themes: ['Food'], emotions: ['Happy'] },
        ],
      });

      const reviews = [{ rawText: 'Great food!' }];
      const results = await geminiService.analyzeReviewBatch(reviews, 'Restaurant', () => {});

      expect(results).toHaveLength(1);
      expect(results[0].sentimentLabel).toBe('positive');
    });

    it('falls back to neutral on error', async () => {
      apiModule.geminiAPI.analyze.mockRejectedValue(new Error('API Error'));

      const reviews = [{ rawText: 'Test' }];
      const results = await geminiService.analyzeReviewBatch(reviews, 'General', () => {});

      expect(results).toHaveLength(1);
      expect(results[0].sentimentLabel).toBe('neutral');
    });

    it('processes in batches of 5', async () => {
      apiModule.geminiAPI.analyze.mockResolvedValue({
        analyses: [{ sentimentScore: 70, sentimentLabel: 'neutral', themes: [], emotions: [] }],
      });

      const reviews = Array.from({ length: 12 }, (_, i) => ({ rawText: `Review ${i}` }));
      await geminiService.analyzeReviewBatch(reviews, 'Retail', () => {});

      expect(apiModule.geminiAPI.analyze).toHaveBeenCalledTimes(3);
    });
  });

  describe('generateResponseDraft', () => {
    it('returns draft from backend', async () => {
      apiModule.geminiAPI.draft.mockResolvedValue({ draft: 'Thank you for your feedback!' });

      const result = await geminiService.generateResponseDraft('Great service!', 'Professional', 'Cafe', 'Restaurant');
      expect(result).toBe('Thank you for your feedback!');
    });

    it('throws on failure when both providers fail', async () => {
      apiModule.geminiAPI.draft.mockRejectedValue(new Error('Backend failed'));

      await expect(geminiService.generateResponseDraft('Review', 'Professional', 'Biz', 'General'))
        .rejects.toThrow();
    });
  });

  describe('chatWithDatabase', () => {
    it('returns response from backend', async () => {
      apiModule.geminiAPI.chat.mockResolvedValue({ response: 'Customers love the food!' });

      const result = await geminiService.chatWithDatabase('What do customers like?', [{ rawText: 'Love the food!' }], []);
      expect(result).toContain('Customers love the food');
    });

    it('throws on failure when both providers fail', async () => {
      apiModule.geminiAPI.chat.mockRejectedValue(new Error('Oracle error'));

      await expect(geminiService.chatWithDatabase('query', [], []))
        .rejects.toThrow();
    });
  });

  describe('analyzeWithTemplate', () => {
    it('returns parsed analysis', async () => {
      const mockResult = { summary: 'Good delivery', score: 85, findings: ['Fast'], recommendations: ['Keep up'] };
      apiModule.geminiAPI.custom.mockResolvedValue({ result: mockResult });

      const result = await geminiService.analyzeWithTemplate('Fast delivery!', 'Analyze speed', 'Restaurant');
      expect(result.summary).toBe('Good delivery');
      expect(result.score).toBe(85);
    });

    it('throws on failure when both providers fail', async () => {
      apiModule.geminiAPI.custom.mockRejectedValue(new Error('Failed'));

      await expect(geminiService.analyzeWithTemplate('Review', 'template', 'General'))
        .rejects.toThrow();
    });
  });

  describe('testApiKey', () => {
    it('returns true when backend confirms', async () => {
      apiModule.geminiAPI.testKey.mockResolvedValue({ valid: true });
      expect(await geminiService.testApiKey()).toBe(true);
    });

    it('returns false when both providers fail', async () => {
      apiModule.geminiAPI.testKey.mockRejectedValue(new Error('Failed'));
      expect(await geminiService.testApiKey()).toBe(false);
    });
  });
});
