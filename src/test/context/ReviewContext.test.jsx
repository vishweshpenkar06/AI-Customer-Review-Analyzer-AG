import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { ReviewProvider, useReviews } from '../../context/ReviewContext';
import { AuthProvider } from '../../context/AuthContext';

// Mock the API module
vi.mock('../../services/api', () => ({
  authAPI: {
    signup: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    me: vi.fn().mockResolvedValue({ user: { id: '1', email: 'test@example.com' } }),
    update: vi.fn(),
  },
  reviewsAPI: {
    list: vi.fn().mockResolvedValue({ reviews: [] }),
    add: vi.fn(),
    delete: vi.fn(),
    deleteAll: vi.fn(),
  },
  analysesAPI: {
    list: vi.fn().mockResolvedValue({ analyses: [] }),
    add: vi.fn(),
    bulkAdd: vi.fn(),
  },
  geminiAPI: {
    analyze: vi.fn(),
    briefing: vi.fn(),
    draft: vi.fn(),
    chat: vi.fn(),
    custom: vi.fn(),
    testKey: vi.fn(),
  },
}));

import { reviewsAPI, analysesAPI, authAPI } from '../../services/api';

const wrapper = ({ children }) => (
  <AuthProvider>
    <ReviewProvider>{children}</ReviewProvider>
  </AuthProvider>
);

describe('ReviewContext', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    authAPI.me.mockResolvedValue({ user: { id: '1', email: 'test@example.com' } });
    localStorage.setItem('reviewiq_token', 'mock-token');
  });

  it('starts with empty data', async () => {
    const { result } = renderHook(() => useReviews(), { wrapper });
    
    await waitFor(() => {
      expect(result.current).not.toBeNull();
    });
    
    expect(result.current.reviews).toEqual([]);
    expect(result.current.analyses).toEqual([]);
  });

  it('addReviews adds reviews with IDs and dates', async () => {
    const newReviews = [
      { rawText: 'Great service!', starRating: 5 },
      { rawText: 'Needs improvement', starRating: 3 },
    ];
    const addedReviews = [
      { id: 'r1', rawText: 'Great service!', starRating: 5 },
      { id: 'r2', rawText: 'Needs improvement', starRating: 3 },
    ];
    reviewsAPI.add.mockResolvedValue({ reviews: addedReviews });

    const { result } = renderHook(() => useReviews(), { wrapper });

    await waitFor(() => expect(result.current).not.toBeNull());

    let returned;
    await act(async () => {
      returned = await result.current.addReviews(newReviews);
    });

    expect(result.current.reviews).toHaveLength(2);
    expect(returned).toHaveLength(2);
    expect(reviewsAPI.add).toHaveBeenCalledWith(newReviews);
  });

  it('addAnalysis stores analysis by reviewId', async () => {
    const analysis = { reviewId: 'r1', sentimentScore: 80, sentimentLabel: 'positive', themes: ['Food'] };
    analysesAPI.add.mockResolvedValue({ analysis });

    const { result } = renderHook(() => useReviews(), { wrapper });

    await waitFor(() => expect(result.current).not.toBeNull());

    await act(async () => {
      await result.current.addAnalysis(analysis);
    });

    expect(result.current.analyses).toHaveLength(1);
    expect(result.current.analyses[0].reviewId).toBe('r1');
  });

  it('addAnalysis replaces existing analysis for same reviewId', async () => {
    const a1 = { reviewId: 'r1', sentimentScore: 50, sentimentLabel: 'neutral' };
    const a2 = { reviewId: 'r1', sentimentScore: 90, sentimentLabel: 'positive' };
    analysesAPI.add.mockResolvedValue({ analysis: a1 });

    const { result } = renderHook(() => useReviews(), { wrapper });

    await waitFor(() => expect(result.current).not.toBeNull());

    await act(async () => { await result.current.addAnalysis(a1); });
    analysesAPI.add.mockResolvedValue({ analysis: a2 });
    await act(async () => { await result.current.addAnalysis(a2); });

    expect(result.current.analyses).toHaveLength(1);
    expect(result.current.analyses[0].sentimentScore).toBe(90);
  });

  it('addResponse stores response with ID and timestamp', async () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    await waitFor(() => expect(result.current).not.toBeNull());

    act(() => {
      result.current.addResponse({ text: 'Thank you!', reviewId: 'r1' });
    });

    expect(result.current.responses).toHaveLength(1);
    expect(result.current.responses[0].text).toBe('Thank you!');
    expect(result.current.responses[0].id).toBeDefined();
    expect(result.current.responses[0].createdAt).toBeDefined();
  });

  it('addToDraftQueue adds draft with pending status', async () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    await waitFor(() => expect(result.current).not.toBeNull());

    act(() => {
      result.current.addToDraftQueue({ text: 'We apologize...', reviewId: 'r1', tone: 'Apologetic' });
    });

    expect(result.current.draftQueue).toHaveLength(1);
    expect(result.current.draftQueue[0].status).toBe('pending');
    expect(result.current.draftQueue[0].generatedAt).toBeDefined();
  });

  it('resolveDraft removes draft from queue', async () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    await waitFor(() => expect(result.current).not.toBeNull());

    act(() => {
      result.current.addToDraftQueue({ text: 'Draft 1', reviewId: 'r1' });
      result.current.addToDraftQueue({ text: 'Draft 2', reviewId: 'r2' });
    });

    expect(result.current.draftQueue).toHaveLength(2);
    const draftId = result.current.draftQueue[0].id;

    act(() => {
      result.current.resolveDraft(draftId, 'approve');
    });

    expect(result.current.draftQueue).toHaveLength(1);
    expect(result.current.draftQueue[0].text).toBe('Draft 2');
  });

  it('addChatMessage stores messages with role and text', async () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    await waitFor(() => expect(result.current).not.toBeNull());

    act(() => {
      result.current.addChatMessage('user', 'Hello');
      result.current.addChatMessage('assistant', 'Hi there!');
    });

    expect(result.current.chatHistory).toHaveLength(2);
    expect(result.current.chatHistory[0].role).toBe('user');
    expect(result.current.chatHistory[0].text).toBe('Hello');
    expect(result.current.chatHistory[1].role).toBe('assistant');
  });

  it('clearChatHistory empties the chat', async () => {
    const { result } = renderHook(() => useReviews(), { wrapper });

    await waitFor(() => expect(result.current).not.toBeNull());

    act(() => {
      result.current.addChatMessage('user', 'Hello');
    });
    expect(result.current.chatHistory).toHaveLength(1);

    act(() => {
      result.current.clearChatHistory();
    });
    expect(result.current.chatHistory).toHaveLength(0);
  });

  it('deleteAllData clears everything', async () => {
    reviewsAPI.deleteAll.mockResolvedValue({});

    const { result } = renderHook(() => useReviews(), { wrapper });

    await waitFor(() => expect(result.current).not.toBeNull());

    act(() => {
      result.current.addChatMessage('user', 'Hello');
      result.current.addResponse({ text: 'Thanks' });
      result.current.addToDraftQueue({ text: 'Draft' });
    });

    await act(async () => {
      await result.current.deleteAllData();
    });

    expect(result.current.reviews).toHaveLength(0);
    expect(result.current.analyses).toHaveLength(0);
    expect(result.current.chatHistory).toHaveLength(0);
    expect(result.current.draftQueue).toHaveLength(0);
  });

  it('getStats computes correct aggregates', async () => {
    reviewsAPI.list.mockResolvedValue({
      reviews: [
        { id: 'r1', rawText: 'Good', starRating: 5, reviewDate: '2024-01-01' },
        { id: 'r2', rawText: 'Bad', starRating: 1, reviewDate: '2024-01-02' },
      ],
    });
    analysesAPI.list.mockResolvedValue({
      analyses: [
        { reviewId: 'r1', sentimentScore: 90, sentimentLabel: 'positive', themes: ['Service'] },
        { reviewId: 'r2', sentimentScore: 20, sentimentLabel: 'negative', themes: ['Wait Time'] },
      ],
    });

    const { result } = renderHook(() => useReviews(), { wrapper });

    await waitFor(() => {
      expect(result.current.reviews).toHaveLength(2);
    });

    const stats = result.current.getStats();
    expect(stats).not.toBeNull();
    expect(stats.total).toBe(2);
    expect(stats.avgScore).toBe(55);
    expect(stats.positive).toBe(1);
    expect(stats.negative).toBe(1);
    expect(stats.neutral).toBe(0);
    expect(stats.topThemes).toHaveLength(2);
    expect(stats.highRiskCount).toBe(1);
  });

  it('getHeatmapData groups by day of week', async () => {
    reviewsAPI.list.mockResolvedValue({
      reviews: [
        { id: 'r1', reviewDate: '2024-01-01' }, // Monday
        { id: 'r2', reviewDate: '2024-01-01' }, // Monday
      ],
    });
    analysesAPI.list.mockResolvedValue({
      analyses: [
        { reviewId: 'r1', sentimentScore: 80 },
        { reviewId: 'r2', sentimentScore: 60 },
      ],
    });

    const { result } = renderHook(() => useReviews(), { wrapper });

    await waitFor(() => {
      expect(result.current.reviews).toHaveLength(2);
    });

    const heatmap = result.current.getHeatmapData();
    expect(heatmap).toHaveLength(7);
    const monday = heatmap.find(d => d.day === 'Mon');
    expect(monday.volume).toBe(2);
    expect(monday.avgScore).toBe(70);
  });

  it('getTrendData groups by date', async () => {
    reviewsAPI.list.mockResolvedValue({
      reviews: [
        { id: 'r1', reviewDate: '2024-01-01' },
        { id: 'r2', reviewDate: '2024-01-01' },
        { id: 'r3', reviewDate: '2024-01-02' },
      ],
    });
    analysesAPI.list.mockResolvedValue({
      analyses: [
        { reviewId: 'r1', sentimentScore: 80, sentimentLabel: 'positive' },
        { reviewId: 'r2', sentimentScore: 60, sentimentLabel: 'neutral' },
        { reviewId: 'r3', sentimentScore: 40, sentimentLabel: 'negative' },
      ],
    });

    const { result } = renderHook(() => useReviews(), { wrapper });

    await waitFor(() => {
      expect(result.current.reviews).toHaveLength(3);
    });

    const trend = result.current.getTrendData();
    expect(trend).toHaveLength(2);
    expect(trend[0].date).toBe('2024-01-01');
    expect(trend[0].total).toBe(2);
    expect(trend[0].score).toBe(70);
    expect(trend[1].date).toBe('2024-01-02');
    expect(trend[1].total).toBe(1);
  });
});
