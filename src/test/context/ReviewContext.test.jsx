import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { ReviewProvider, useReviews } from '../../context/ReviewContext';

const wrapper = ({ children }) => <ReviewProvider>{children}</ReviewProvider>;

describe('ReviewContext', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts with empty data', () => {
    const { result } = renderHook(() => useReviews(), { wrapper });
    expect(result.current.reviews).toEqual([]);
    expect(result.current.analyses).toEqual([]);
    expect(result.current.responses).toEqual([]);
    expect(result.current.chatHistory).toEqual([]);
    expect(result.current.draftQueue).toEqual([]);
  });

  it('addReviews adds reviews with IDs and dates', () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    act(() => {
      result.current.addReviews([
        { rawText: 'Great food!', platformLabel: 'Google' },
        { rawText: 'Bad service', platformLabel: 'Yelp', starRating: 2 },
      ]);
    });

    expect(result.current.reviews).toHaveLength(2);
    expect(result.current.reviews[0].id).toBeDefined();
    expect(result.current.reviews[0].rawText).toBe('Great food!');
    expect(result.current.reviews[0].reviewDate).toBeDefined();
    expect(result.current.reviews[0].createdAt).toBeDefined();
  });

  it('addAnalysis stores analysis by reviewId', () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    let reviewId;
    act(() => {
      const added = result.current.addReviews([{ rawText: 'Test review' }]);
      reviewId = added[0].id;
    });

    act(() => {
      result.current.addAnalysis({
        reviewId,
        sentimentScore: 85,
        sentimentLabel: 'positive',
        themes: ['Food Quality'],
        emotions: ['Happy'],
      });
    });

    expect(result.current.analyses).toHaveLength(1);
    expect(result.current.analyses[0].reviewId).toBe(reviewId);
    expect(result.current.analyses[0].sentimentScore).toBe(85);
  });

  it('addAnalysis replaces existing analysis for same reviewId', () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    let reviewId;
    act(() => {
      const added = result.current.addReviews([{ rawText: 'Test review' }]);
      reviewId = added[0].id;
    });

    act(() => {
      result.current.addAnalysis({ reviewId, sentimentScore: 50, sentimentLabel: 'neutral' });
    });

    act(() => {
      result.current.addAnalysis({ reviewId, sentimentScore: 90, sentimentLabel: 'positive' });
    });

    expect(result.current.analyses).toHaveLength(1);
    expect(result.current.analyses[0].sentimentScore).toBe(90);
  });

  it('addResponse stores response with ID and timestamp', () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    act(() => {
      result.current.addResponse({ reviewId: 'r1', responseText: 'Thank you!', toneUsed: 'Grateful' });
    });

    expect(result.current.responses).toHaveLength(1);
    expect(result.current.responses[0].id).toBeDefined();
    expect(result.current.responses[0].responseText).toBe('Thank you!');
    expect(result.current.responses[0].createdAt).toBeDefined();
  });

  it('addToDraftQueue adds draft with pending status', () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    act(() => {
      result.current.addToDraftQueue({ reviewId: 'r1', draftText: 'Draft response', reviewRef: { rawText: 'Bad review' } });
    });

    expect(result.current.draftQueue).toHaveLength(1);
    expect(result.current.draftQueue[0].status).toBe('pending');
    expect(result.current.draftQueue[0].generatedAt).toBeDefined();
  });

  it('resolveDraft removes draft from queue', () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    act(() => {
      result.current.addToDraftQueue({ reviewId: 'r1', draftText: 'Draft' });
    });

    const draftId = result.current.draftQueue[0].id;

    act(() => {
      result.current.resolveDraft(draftId, 'approve');
    });

    expect(result.current.draftQueue).toHaveLength(0);
  });

  it('addChatMessage stores messages with role and text', () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    act(() => {
      result.current.addChatMessage('user', 'Hello Oracle');
    });

    expect(result.current.chatHistory).toHaveLength(1);
    expect(result.current.chatHistory[0].role).toBe('user');
    expect(result.current.chatHistory[0].text).toBe('Hello Oracle');
  });

  it('clearChatHistory empties the chat', () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    act(() => {
      result.current.addChatMessage('user', 'Hello');
      result.current.addChatMessage('ai', 'Hi there');
    });

    expect(result.current.chatHistory).toHaveLength(2);

    act(() => {
      result.current.clearChatHistory();
    });

    expect(result.current.chatHistory).toHaveLength(0);
  });

  it('deleteAllData clears everything', () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    act(() => {
      result.current.addReviews([{ rawText: 'Test' }]);
      result.current.addChatMessage('user', 'Hi');
    });

    act(() => {
      result.current.deleteAllData();
    });

    expect(result.current.reviews).toEqual([]);
    expect(result.current.analyses).toEqual([]);
    expect(result.current.chatHistory).toEqual([]);
  });

  it('getStats computes correct aggregates', () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    let ids;
    act(() => {
      ids = result.current.addReviews([
        { rawText: 'Good', starRating: 5 },
        { rawText: 'Bad', starRating: 1 },
        { rawText: 'Ok', starRating: 3 },
      ]);
    });

    act(() => {
      result.current.addAnalysis({ reviewId: ids[0].id, sentimentScore: 90, sentimentLabel: 'positive', themes: ['Food'] });
      result.current.addAnalysis({ reviewId: ids[1].id, sentimentScore: 15, sentimentLabel: 'negative', themes: ['Food', 'Service'] });
      result.current.addAnalysis({ reviewId: ids[2].id, sentimentScore: 55, sentimentLabel: 'neutral', themes: ['Ambiance'] });
    });

    const stats = result.current.getStats();
    expect(stats.total).toBe(3);
    expect(stats.positive).toBe(1);
    expect(stats.negative).toBe(1);
    expect(stats.neutral).toBe(1);
    expect(stats.avgScore).toBe(53); // (90+15+55)/3 = 53
    expect(stats.topThemes[0].name).toBe('Food');
    expect(stats.topThemes[0].count).toBe(2);
    expect(stats.highRiskCount).toBe(1); // score < 30
  });

  it('getHeatmapData groups by day of week', () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    let ids;
    act(() => {
      ids = result.current.addReviews([
        { rawText: 'Review 1', reviewDate: '2025-01-06' }, // Monday
        { rawText: 'Review 2', reviewDate: '2025-01-06' }, // Monday
      ]);
    });

    act(() => {
      result.current.addAnalysis({ reviewId: ids[0].id, sentimentScore: 80 });
      result.current.addAnalysis({ reviewId: ids[1].id, sentimentScore: 60 });
    });

    const heatmap = result.current.getHeatmapData();
    const monday = heatmap.find(d => d.day === 'Mon');
    expect(monday.volume).toBe(2);
    expect(monday.avgScore).toBe(70);
  });

  it('getTrendData groups by date', () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    let ids;
    act(() => {
      ids = result.current.addReviews([
        { rawText: 'R1', reviewDate: '2025-01-01' },
        { rawText: 'R2', reviewDate: '2025-01-01' },
        { rawText: 'R3', reviewDate: '2025-01-02' },
      ]);
    });

    act(() => {
      result.current.addAnalysis({ reviewId: ids[0].id, sentimentScore: 80, sentimentLabel: 'positive' });
      result.current.addAnalysis({ reviewId: ids[1].id, sentimentScore: 60, sentimentLabel: 'neutral' });
      result.current.addAnalysis({ reviewId: ids[2].id, sentimentScore: 40, sentimentLabel: 'negative' });
    });

    const trend = result.current.getTrendData();
    expect(trend).toHaveLength(2);
    expect(trend[0].date).toBe('2025-01-01');
    expect(trend[0].total).toBe(2);
    expect(trend[0].score).toBe(70); // (80+60)/2
    expect(trend[0].positive).toBe(1);
    expect(trend[0].neutral).toBe(1);
    expect(trend[1].date).toBe('2025-01-02');
    expect(trend[1].total).toBe(1);
  });

  it('persists data to localStorage', () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    act(() => {
      result.current.addReviews([{ rawText: 'Persisted review' }]);
    });

    const stored = JSON.parse(localStorage.getItem('v3_reviews'));
    expect(stored).toHaveLength(1);
    expect(stored[0].rawText).toBe('Persisted review');
  });

  it('restores data from localStorage on mount', () => {
    localStorage.setItem('v3_reviews', JSON.stringify([
      { id: '1', rawText: 'Stored review', reviewDate: '2025-01-01', createdAt: Date.now() },
    ]));
    localStorage.setItem('v3_analyses', JSON.stringify([
      { reviewId: '1', sentimentScore: 75, sentimentLabel: 'positive' },
    ]));

    const { result } = renderHook(() => useReviews(), { wrapper });
    expect(result.current.reviews).toHaveLength(1);
    expect(result.current.analyses).toHaveLength(1);
  });
});
