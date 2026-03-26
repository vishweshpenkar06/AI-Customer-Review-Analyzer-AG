import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const ReviewContext = createContext(null);

const STORAGE_KEYS = {
  reviews: 'reviewiq_reviews',
  analyses: 'reviewiq_analyses',
  responses: 'reviewiq_responses',
  reports: 'reviewiq_reports',
};

const load = (key) => {
  try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; }
};

const save = (key, data) => {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch {}
};

export function ReviewProvider({ children }) {
  const [reviews, setReviews]     = useState(() => load(STORAGE_KEYS.reviews));
  const [analyses, setAnalyses]   = useState(() => load(STORAGE_KEYS.analyses));
  const [responses, setResponses] = useState(() => load(STORAGE_KEYS.responses));
  const [reports, setReports]     = useState(() => load(STORAGE_KEYS.reports));
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState({ current: 0, total: 0 });

  // Persist on change
  useEffect(() => { save(STORAGE_KEYS.reviews,   reviews);   }, [reviews]);
  useEffect(() => { save(STORAGE_KEYS.analyses,  analyses);  }, [analyses]);
  useEffect(() => { save(STORAGE_KEYS.responses, responses); }, [responses]);
  useEffect(() => { save(STORAGE_KEYS.reports,   reports);   }, [reports]);

  const addReviews = useCallback((newReviews) => {
    const withIds = newReviews.map(r => ({
      id: crypto.randomUUID(),
      batchId: r.batchId || crypto.randomUUID(),
      rawText: r.rawText || r.text || '',
      starRating: r.starRating || r.rating || null,
      platformLabel: r.platformLabel || r.platform || 'Other',
      reviewDate: r.reviewDate || r.date || new Date().toISOString().split('T')[0],
      uploadedAt: new Date().toISOString(),
    }));
    setReviews(prev => [...prev, ...withIds]);
    return withIds;
  }, []);

  const addAnalysis = useCallback((analysis) => {
    setAnalyses(prev => {
      const filtered = prev.filter(a => a.reviewId !== analysis.reviewId);
      return [...filtered, { ...analysis, id: crypto.randomUUID(), generatedAt: new Date().toISOString() }];
    });
  }, []);

  const getAnalysisForReview = useCallback((reviewId) => {
    return analyses.find(a => a.reviewId === reviewId) || null;
  }, [analyses]);

  const addResponse = useCallback((response) => {
    setResponses(prev => [...prev, {
      id: crypto.randomUUID(),
      ...response,
      createdAt: new Date().toISOString(),
      isEdited: false,
    }]);
  }, []);

  const getResponsesForReview = useCallback((reviewId) => {
    return responses.filter(r => r.reviewId === reviewId);
  }, [responses]);

  const deleteAllData = useCallback(() => {
    setReviews([]); setAnalyses([]); setResponses([]); setReports([]);
    Object.values(STORAGE_KEYS).forEach(k => localStorage.removeItem(k));
  }, []);

  const addReport = useCallback((report) => {
    const r = { id: crypto.randomUUID(), ...report, generatedAt: new Date().toISOString() };
    setReports(prev => [r, ...prev]);
    return r;
  }, []);

  // Derived stats
  const getStats = useCallback(() => {
    if (!analyses.length) return null;
    const pos = analyses.filter(a => a.sentimentLabel === 'positive').length;
    const neg = analyses.filter(a => a.sentimentLabel === 'negative').length;
    const neu = analyses.filter(a => a.sentimentLabel === 'neutral').length;
    const avgScore = analyses.reduce((s, a) => s + (a.sentimentScore || 50), 0) / analyses.length;
    const withRating = reviews.filter(r => r.starRating);
    const avgRating = withRating.length
      ? withRating.reduce((s, r) => s + Number(r.starRating), 0) / withRating.length
      : null;

    // Theme frequency
    const themeCount = {};
    analyses.forEach(a => (a.themes || []).forEach(t => {
      themeCount[t] = (themeCount[t] || 0) + 1;
    }));
    const topThemes = Object.entries(themeCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, count]) => ({ name, count }));

    return { total: reviews.length, positive: pos, negative: neg, neutral: neu,
             avgScore: Math.round(avgScore), avgRating, topThemes,
             responseRate: responses.length && reviews.length
               ? Math.round((responses.length / reviews.length) * 100) : 0 };
  }, [analyses, reviews, responses]);

  // Trend data (last 30 days)
  const getTrendData = useCallback(() => {
    const days = 30;
    const now = new Date();
    return Array.from({ length: days }, (_, i) => {
      const d = new Date(now);
      d.setDate(d.getDate() - (days - 1 - i));
      const dateStr = d.toISOString().split('T')[0];
      const dayReviews = reviews.filter(r => r.reviewDate === dateStr || r.uploadedAt?.startsWith(dateStr));
      const dayAnalyses = dayReviews.map(r => analyses.find(a => a.reviewId === r.id)).filter(Boolean);
      const avgScore = dayAnalyses.length
        ? dayAnalyses.reduce((s, a) => s + (a.sentimentScore || 50), 0) / dayAnalyses.length
        : null;
      return {
        date: d.toLocaleDateString('en', { month: 'short', day: 'numeric' }),
        score: avgScore ? Math.round(avgScore) : null,
        positive: dayAnalyses.filter(a => a.sentimentLabel === 'positive').length,
        negative: dayAnalyses.filter(a => a.sentimentLabel === 'negative').length,
        neutral:  dayAnalyses.filter(a => a.sentimentLabel === 'neutral').length,
        total: dayReviews.length,
      };
    });
  }, [reviews, analyses]);

  return (
    <ReviewContext.Provider value={{
      reviews, analyses, responses, reports,
      isAnalyzing, setIsAnalyzing, analyzeProgress, setAnalyzeProgress,
      addReviews, addAnalysis, getAnalysisForReview,
      addResponse, getResponsesForReview,
      deleteAllData, addReport, getStats, getTrendData,
    }}>
      {children}
    </ReviewContext.Provider>
  );
}

export const useReviews = () => {
  const ctx = useContext(ReviewContext);
  if (!ctx) throw new Error('useReviews must be used inside ReviewProvider');
  return ctx;
};
