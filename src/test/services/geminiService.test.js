import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getStoredApiKey, saveApiKey, hasApiKey,
  analyzeReviewBatch, generateExecutiveBriefing,
  generateResponseDraft, chatWithDatabase,
  testApiKey, getTokenUsage, analyzeWithTemplate,
} from '../../services/geminiService';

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

import { geminiAPI } from '../../services/api';

describe('geminiService', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe('API Key Management', () => {
    it('getStoredApiKey returns empty string (server-side now)', () => {
      expect(getStoredApiKey()).toBe('');
    });

    it('hasApiKey always returns true (backend manages key)', () => {
      expect(hasApiKey()).toBe(true);
    });

    it('saveApiKey is a no-op with warning', () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      saveApiKey('test-key');
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe('analyzeReviewBatch', () => {
    it('returns neutral fallback when API fails', async () => {
      geminiAPI.analyze.mockRejectedValue(new Error('API Error'));

      const reviews = [{ rawText: 'Great food!' }, { rawText: 'Bad service' }];
      const results = await analyzeReviewBatch(reviews, 'Restaurant');

      expect(results).toHaveLength(2);
      expect(results[0].sentimentLabel).toBe('neutral');
      expect(results[1].sentimentLabel).toBe('neutral');
    });

    it('processes reviews in batches of 5', async () => {
      let callCount = 0;
      geminiAPI.analyze.mockImplementation(() => {
        callCount++;
        const batchSize = callCount < 3 ? 5 : 2;
        const analyses = Array.from({ length: batchSize }, () => ({
          sentimentScore: 80, sentimentLabel: 'positive', themes: ['Food'], emotions: ['Happy'],
        }));
        return Promise.resolve({ analyses });
      });

      const reviews = Array.from({ length: 12 }, (_, i) => ({ rawText: `Review ${i}` }));
      const results = await analyzeReviewBatch(reviews, 'Retail', () => {});

      expect(results).toHaveLength(12);
      expect(geminiAPI.analyze).toHaveBeenCalledTimes(3);
    });

    it('calls onProgress callback', async () => {
      geminiAPI.analyze.mockResolvedValue({
        analyses: [{ sentimentScore: 70, sentimentLabel: 'neutral', themes: [], emotions: [] }]
      });

      const onProgress = vi.fn();
      const reviews = [{ rawText: 'Test' }];
      await analyzeReviewBatch(reviews, 'General', onProgress);

      expect(onProgress).toHaveBeenCalledWith(1, 1);
    });
  });

  describe('generateExecutiveBriefing', () => {
    it('returns briefing text on success', async () => {
      geminiAPI.briefing.mockResolvedValue({ briefing: 'Good afternoon. Your reviews are healthy.' });

      const result = await generateExecutiveBriefing(
        { total: 20, avgScore: 80, negative: 1, topThemes: [{ name: 'Service' }] },
        [{ rawText: 'Great place' }]
      );

      expect(result).toBe('Good afternoon. Your reviews are healthy.');
    });

    it('returns fallback on error', async () => {
      geminiAPI.briefing.mockRejectedValue(new Error('Network error'));

      const result = await generateExecutiveBriefing(
        { total: 5, avgScore: 60, negative: 2, topThemes: [] },
        []
      );

      expect(result).toContain('unavailable');
    });
  });

  describe('generateResponseDraft', () => {
    it('throws when API fails', async () => {
      geminiAPI.draft.mockRejectedValue(new Error('API Error'));

      await expect(generateResponseDraft('Bad review', 'Professional', 'Biz', 'General'))
        .rejects.toThrow('Drafting failed');
    });

    it('returns drafted response on success', async () => {
      geminiAPI.draft.mockResolvedValue({ draft: 'We apologize for the inconvenience.' });

      const result = await generateResponseDraft('Terrible food', 'Apologetic', 'Cafe', 'Restaurant');
      expect(result).toBe('We apologize for the inconvenience.');
    });
  });

  describe('chatWithDatabase', () => {
    it('throws when API fails', async () => {
      geminiAPI.chat.mockRejectedValue(new Error('API Error'));

      await expect(chatWithDatabase('query', [], []))
        .rejects.toThrow('Oracle unavailable');
    });

    it('returns AI response on success', async () => {
      geminiAPI.chat.mockResolvedValue({ response: 'Based on the reviews, customers love the food.' });

      const result = await chatWithDatabase(
        'What do customers like?',
        [{ rawText: 'Love the food!' }],
        []
      );

      expect(result).toContain('customers love the food');
    });
  });

  describe('analyzeWithTemplate', () => {
    it('throws when API fails', async () => {
      geminiAPI.custom.mockRejectedValue(new Error('API Error'));

      await expect(analyzeWithTemplate('Review', 'template', 'General'))
        .rejects.toThrow('Custom analysis failed');
    });

    it('returns parsed analysis on success', async () => {
      const mockResult = {
        summary: 'Good delivery speed',
        score: 85,
        findings: ['Fast delivery', 'Hot food'],
        recommendations: ['Keep it up'],
      };
      geminiAPI.custom.mockResolvedValue({ result: mockResult });

      const result = await analyzeWithTemplate('Fast delivery!', 'Analyze delivery speed', 'Restaurant');
      expect(result.summary).toBe('Good delivery speed');
      expect(result.score).toBe(85);
      expect(result.findings).toHaveLength(2);
    });
  });

  describe('testApiKey', () => {
    it('returns true when backend confirms key is valid', async () => {
      geminiAPI.testKey.mockResolvedValue({ valid: true });

      const result = await testApiKey();
      expect(result).toBe(true);
    });

    it('returns false when backend confirms key is invalid', async () => {
      geminiAPI.testKey.mockResolvedValue({ valid: false });

      const result = await testApiKey();
      expect(result).toBe(false);
    });

    it('returns false when API call fails', async () => {
      geminiAPI.testKey.mockRejectedValue(new Error('Network error'));

      const result = await testApiKey();
      expect(result).toBe(false);
    });
  });
});
