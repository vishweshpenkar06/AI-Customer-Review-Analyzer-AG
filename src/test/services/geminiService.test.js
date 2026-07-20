import { describe, it, expect, beforeEach, vi } from 'vitest';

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

import {
  hasApiKey,
  getStoredApiKey,
  saveApiKey,
  getActiveProvider,
  testApiKey,
  analyzeReviewBatch,
  generateResponseDraft,
  chatWithDatabase,
  analyzeWithTemplate,
} from '../../services/geminiService';
import { geminiAPI } from '../../services/api';
import { unifiedAI } from '../../services/unifiedAI';

describe('geminiService', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe('API Key Management', () => {
    it('hasApiKey always returns true', () => {
      expect(hasApiKey()).toBe(true);
    });

    it('getStoredApiKey returns stored key or empty', () => {
      expect(getStoredApiKey()).toBe('');
      localStorage.setItem('hf_api_key', 'test-key');
      expect(getStoredApiKey()).toBe('test-key');
    });

    it('saveApiKey stores key and inits HuggingFace', () => {
      saveApiKey('hf_test_key');
      expect(unifiedAI.init).toHaveBeenCalled();
    });
  });

  describe('getActiveProvider', () => {
    it('returns provider info', () => {
      const info = getActiveProvider();
      expect(info).toHaveProperty('name');
      expect(info).toHaveProperty('model');
    });
  });

  describe('analyzeReviewBatch', () => {
    it('processes reviews via backend proxy', async () => {
      geminiAPI.analyze.mockResolvedValue({
        analyses: [
          { sentimentScore: 80, sentimentLabel: 'positive', themes: ['Food'], emotions: ['Happy'] },
        ],
      });

      const reviews = [{ rawText: 'Great food!' }];
      const results = await analyzeReviewBatch(reviews, 'Restaurant', () => {});

      expect(results).toHaveLength(1);
      expect(results[0].sentimentLabel).toBe('positive');
    });

    it('falls back to neutral on error', async () => {
      geminiAPI.analyze.mockRejectedValue(new Error('API Error'));

      const reviews = [{ rawText: 'Test' }];
      const results = await analyzeReviewBatch(reviews, 'General', () => {});

      expect(results).toHaveLength(1);
      expect(results[0].sentimentLabel).toBe('neutral');
    });

    it('processes in batches of 5', async () => {
      geminiAPI.analyze.mockResolvedValue({
        analyses: [{ sentimentScore: 70, sentimentLabel: 'neutral', themes: [], emotions: [] }],
      });

      const reviews = Array.from({ length: 12 }, (_, i) => ({ rawText: `Review ${i}` }));
      await analyzeReviewBatch(reviews, 'Retail', () => {});

      expect(geminiAPI.analyze).toHaveBeenCalledTimes(3);
    });
  });

  describe('generateResponseDraft', () => {
    it('returns draft from backend', async () => {
      geminiAPI.draft.mockResolvedValue({ draft: 'Thank you for your feedback!' });

      const result = await generateResponseDraft('Great service!', 'Professional', 'Cafe', 'Restaurant');
      expect(result).toBe('Thank you for your feedback!');
    });

    it('throws on failure when both providers fail', async () => {
      geminiAPI.draft.mockRejectedValue(new Error('Backend failed'));

      await expect(generateResponseDraft('Review', 'Professional', 'Biz', 'General'))
        .rejects.toThrow();
    });
  });

  describe('chatWithDatabase', () => {
    it('returns response from backend', async () => {
      geminiAPI.chat.mockResolvedValue({ response: 'Customers love the food!' });

      const result = await chatWithDatabase('What do customers like?', [{ rawText: 'Love the food!' }], []);
      expect(result).toContain('Customers love the food');
    });

    it('throws on failure when both providers fail', async () => {
      geminiAPI.chat.mockRejectedValue(new Error('Oracle error'));

      await expect(chatWithDatabase('query', [], []))
        .rejects.toThrow();
    });
  });

  describe('analyzeWithTemplate', () => {
    it('returns parsed analysis', async () => {
      const mockResult = { summary: 'Good delivery', score: 85, findings: ['Fast'], recommendations: ['Keep up'] };
      geminiAPI.custom.mockResolvedValue({ result: mockResult });

      const result = await analyzeWithTemplate('Fast delivery!', 'Analyze speed', 'Restaurant');
      expect(result.summary).toBe('Good delivery');
      expect(result.score).toBe(85);
    });

    it('throws on failure when both providers fail', async () => {
      geminiAPI.custom.mockRejectedValue(new Error('Failed'));

      await expect(analyzeWithTemplate('Review', 'template', 'General'))
        .rejects.toThrow();
    });
  });

  describe('testApiKey', () => {
    it('returns true when backend confirms', async () => {
      geminiAPI.testKey.mockResolvedValue({ valid: true });
      expect(await testApiKey()).toBe(true);
    });

    it('returns false when both providers fail', async () => {
      geminiAPI.testKey.mockRejectedValue(new Error('Failed'));
      expect(await testApiKey()).toBe(false);
    });
  });
});
