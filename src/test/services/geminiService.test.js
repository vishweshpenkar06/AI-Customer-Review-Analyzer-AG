import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getStoredApiKey, saveApiKey, hasApiKey,
  analyzeReviewBatch, generateExecutiveBriefing,
  generateResponseDraft, chatWithDatabase,
  testApiKey, getTokenUsage, analyzeWithTemplate,
} from '../../services/geminiService';

describe('geminiService', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe('API Key Management', () => {
    it('getStoredApiKey returns empty string when no key', () => {
      expect(getStoredApiKey()).toBe('');
    });

    it('saveApiKey stores key', () => {
      saveApiKey('test-key-123');
      expect(getStoredApiKey()).toBe('test-key-123');
    });

    it('hasApiKey returns true when key exists', () => {
      expect(hasApiKey()).toBe(false);
      saveApiKey('test-key');
      expect(hasApiKey()).toBe(true);
    });
  });

  describe('analyzeReviewBatch', () => {
    it('returns neutral fallback when API fails', async () => {
      saveApiKey('test-key');
      global.fetch = vi.fn(() => Promise.resolve({ ok: false, json: () => Promise.resolve({ error: { message: 'fail' } }) }));

      const reviews = [{ rawText: 'Great food!' }, { rawText: 'Bad service' }];
      const results = await analyzeReviewBatch(reviews, 'Restaurant');

      expect(results).toHaveLength(2);
      expect(results[0].sentimentLabel).toBe('neutral');
      expect(results[1].sentimentLabel).toBe('neutral');
    });

    it('processes reviews in batches of 5', async () => {
      saveApiKey('test-key');
      let callCount = 0;
      global.fetch = vi.fn(() => {
        callCount++;
        const batchSize = callCount < 3 ? 5 : 2;
        const analyses = Array.from({ length: batchSize }, () => ({
          sentimentScore: 80, sentimentLabel: 'positive', themes: ['Food'], emotions: ['Happy'],
        }));
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            candidates: [{ content: { parts: [{ text: JSON.stringify({ analyses }) }] } }],
            usageMetadata: { totalTokenCount: 100 },
          }),
        });
      });

      const reviews = Array.from({ length: 12 }, (_, i) => ({ rawText: `Review ${i}` }));
      const results = await analyzeReviewBatch(reviews, 'Retail', () => {});

      expect(results).toHaveLength(12);
      expect(global.fetch).toHaveBeenCalledTimes(3);
    });

    it('calls onProgress callback', async () => {
      saveApiKey('test-key');
      global.fetch = vi.fn(() => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          candidates: [{ content: { parts: [{ text: JSON.stringify({ analyses: [
            { sentimentScore: 70, sentimentLabel: 'neutral', themes: [], emotions: [] },
          ] }) }] } }],
          usageMetadata: { totalTokenCount: 50 },
        }),
      }));

      const onProgress = vi.fn();
      const reviews = [{ rawText: 'Test' }];
      await analyzeReviewBatch(reviews, 'General', onProgress);

      expect(onProgress).toHaveBeenCalledWith(1, 1);
    });
  });

  describe('generateExecutiveBriefing', () => {
    it('returns prompt when no API key', async () => {
      const result = await generateExecutiveBriefing({ total: 10, avgScore: 75, negative: 2, topThemes: [{ name: 'Food' }] }, []);
      expect(result).toContain('API Key');
    });

    it('returns briefing text on success', async () => {
      saveApiKey('test-key');
      global.fetch = vi.fn(() => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          candidates: [{ content: { parts: [{ text: 'Good afternoon. Your reviews are healthy.' }] } }],
          usageMetadata: { totalTokenCount: 200 },
        }),
      }));

      const result = await generateExecutiveBriefing(
        { total: 20, avgScore: 80, negative: 1, topThemes: [{ name: 'Service' }] },
        [{ rawText: 'Great place' }]
      );

      expect(result).toBe('Good afternoon. Your reviews are healthy.');
    });

    it('returns fallback on error', async () => {
      saveApiKey('test-key');
      global.fetch = vi.fn(() => Promise.reject(new Error('Network error')));

      const result = await generateExecutiveBriefing(
        { total: 5, avgScore: 60, negative: 2, topThemes: [] },
        []
      );

      expect(result).toContain('unavailable');
    });
  });

  describe('generateResponseDraft', () => {
    it('throws when no API key', async () => {
      await expect(generateResponseDraft('Bad review', 'Professional', 'Biz', 'General'))
        .rejects.toThrow('Drafting failed');
    });

    it('returns drafted response on success', async () => {
      saveApiKey('test-key');
      global.fetch = vi.fn(() => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          candidates: [{ content: { parts: [{ text: 'We apologize for the inconvenience.' }] } }],
          usageMetadata: { totalTokenCount: 100 },
        }),
      }));

      const result = await generateResponseDraft('Terrible food', 'Apologetic', 'Cafe', 'Restaurant');
      expect(result).toBe('We apologize for the inconvenience.');
    });

    it('throws on API failure', async () => {
      saveApiKey('test-key');
      global.fetch = vi.fn(() => Promise.resolve({ ok: false, json: () => Promise.resolve({ error: { message: 'fail' } }) }));

      await expect(generateResponseDraft('Review', 'Professional', 'Biz', 'General'))
        .rejects.toThrow();
    });
  });

  describe('chatWithDatabase', () => {
    it('throws when no API key', async () => {
      await expect(chatWithDatabase('query', [], []))
        .rejects.toThrow('NO_API_KEY');
    });

    it('returns AI response on success', async () => {
      saveApiKey('test-key');
      global.fetch = vi.fn(() => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          candidates: [{ content: { parts: [{ text: 'Based on the reviews, customers love the food.' }] } }],
          usageMetadata: { totalTokenCount: 150 },
        }),
      }));

      const result = await chatWithDatabase(
        'What do customers like?',
        [{ rawText: 'Love the food!' }],
        []
      );

      expect(result).toContain('customers love the food');
    });
  });

  describe('analyzeWithTemplate', () => {
    it('throws when no API key', async () => {
      await expect(analyzeWithTemplate('Review', 'template', 'General'))
        .rejects.toThrow('NO_API_KEY');
    });

    it('returns parsed analysis on success', async () => {
      saveApiKey('test-key');
      const mockResult = {
        summary: 'Good delivery speed',
        score: 85,
        findings: ['Fast delivery', 'Hot food'],
        recommendations: ['Keep it up'],
      };
      global.fetch = vi.fn(() => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          candidates: [{ content: { parts: [{ text: JSON.stringify(mockResult) }] } }],
          usageMetadata: { totalTokenCount: 120 },
        }),
      }));

      const result = await analyzeWithTemplate('Fast delivery!', 'Analyze delivery speed', 'Restaurant');
      expect(result.summary).toBe('Good delivery speed');
      expect(result.score).toBe(85);
      expect(result.findings).toHaveLength(2);
    });
  });

  describe('testApiKey', () => {
    it('throws when no key set', async () => {
      await expect(testApiKey()).rejects.toThrow('NO_API_KEY');
    });

    it('succeeds with valid key', async () => {
      saveApiKey('test-key');
      global.fetch = vi.fn(() => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          candidates: [{ content: { parts: [{ text: 'pong' }] } }],
          usageMetadata: { totalTokenCount: 10 },
        }),
      }));

      await expect(testApiKey()).resolves.not.toThrow();
    });
  });

  describe('Token Usage Tracking', () => {
    it('tracks usage after API calls', async () => {
      saveApiKey('test-key');
      global.fetch = vi.fn(() => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          candidates: [{ content: { parts: [{ text: 'response' }] } }],
          usageMetadata: { totalTokenCount: 50 },
        }),
      }));

      await testApiKey();
      const usage = getTokenUsage();
      expect(usage.totalTokens).toBe(50);
      expect(usage.calls).toBe(1);
      expect(usage.lastCall).toBeDefined();
    });
  });
});
