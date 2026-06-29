// V3 Enterprise Context for ReviewIQ
import { createContext, useContext, useState, useEffect } from 'react';

const ReviewContext = createContext();

export function ReviewProvider({ children }) {
  // Core Data
  const [reviews, setReviews] = useState(() => JSON.parse(localStorage.getItem('v3_reviews')) || []);
  const [analyses, setAnalyses] = useState(() => JSON.parse(localStorage.getItem('v3_analyses')) || []);
  const [responses, setResponses] = useState(() => JSON.parse(localStorage.getItem('v3_responses')) || []);
  
  // V3 Features Data
  const [chatHistory, setChatHistory] = useState(() => JSON.parse(localStorage.getItem('v3_chatHistory')) || []);
  const [draftQueue, setDraftQueue] = useState(() => JSON.parse(localStorage.getItem('v3_draftQueue')) || []);

  // System State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState({ current: 0, total: 0 });
  const [executiveBriefing, setExecutiveBriefing] = useState(() => localStorage.getItem('v3_execBrief') || '');
  const [isDrafting, setIsDrafting] = useState(false);

  // Persistence
  useEffect(() => localStorage.setItem('v3_reviews', JSON.stringify(reviews)), [reviews]);
  useEffect(() => localStorage.setItem('v3_analyses', JSON.stringify(analyses)), [analyses]);
  useEffect(() => localStorage.setItem('v3_responses', JSON.stringify(responses)), [responses]);
  useEffect(() => localStorage.setItem('v3_chatHistory', JSON.stringify(chatHistory)), [chatHistory]);
  useEffect(() => localStorage.setItem('v3_draftQueue', JSON.stringify(draftQueue)), [draftQueue]);
  useEffect(() => localStorage.setItem('v3_execBrief', executiveBriefing), [executiveBriefing]);

  // Core Methods
  const addReviews = (newReviews) => {
    const reviewsWithDates = newReviews.map(r => ({
      ...r,
      id: r.id || crypto.randomUUID(),
      reviewDate: r.reviewDate || new Date().toISOString().split('T')[0],
      createdAt: Date.now()
    }));
    setReviews(prev => [...prev, ...reviewsWithDates]);
    return reviewsWithDates;
  };

  const addAnalysis = (analysis) => {
    setAnalyses(prev => {
      const filtered = prev.filter(a => a.reviewId !== analysis.reviewId);
      return [...filtered, analysis];
    });
  };

  const addResponse = (response) => {
    setResponses(prev => [...prev, { ...response, id: crypto.randomUUID(), createdAt: Date.now() }]);
  };

  const addToDraftQueue = (draft) => {
    setDraftQueue(prev => [...prev, { ...draft, id: crypto.randomUUID(), generatedAt: Date.now(), status: 'pending' }]);
  };

  const resolveDraft = (draftId, action) => {
    // action: 'approve' or 'reject'
    setDraftQueue(prev => prev.filter(d => d.id !== draftId));
    // If approved, could automatically move to `responses`
  };

  const addChatMessage = (role, text) => {
    setChatHistory(prev => [...prev, { role, text, timestamp: Date.now() }]);
  };

  const clearChatHistory = () => setChatHistory([]);

  const deleteAllData = () => {
    setReviews([]); setAnalyses([]); setResponses([]);
    setChatHistory([]); setDraftQueue([]); setExecutiveBriefing('');
    localStorage.clear();
  };

  // Complex Derived Selectors (V3 Analytics)
  const getStats = () => {
    if (!reviews.length) return null;
    const scoredIds = analyses.map(a => a.reviewId);
    const validReviews = reviews.filter(r => scoredIds.includes(r.id));
    if (!validReviews.length) return null;

    let totalScore = 0;
    let pos = 0, neu = 0, neg = 0;
    const themeCounts = {};
    const riskProfiles = [];

    // Map through analyses
    analyses.forEach(a => {
      totalScore += (a.sentimentScore || 50);
      if (a.sentimentLabel === 'positive') pos++;
      else if (a.sentimentLabel === 'negative') {
        neg++;
        // Identify high risk (low score + strong negative emotions)
        if (a.sentimentScore < 30) riskProfiles.push(a.reviewId);
      }
      else neu++;

      (a.themes || []).forEach(t => {
        themeCounts[t] = (themeCounts[t] || 0) + 1;
      });
    });

    const topThemes = Object.entries(themeCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10); // get top 10

    const ratingsStr = validReviews.filter(r => r.starRating).map(r => r.starRating);
    const avgRating = ratingsStr.length ? ratingsStr.reduce((a,b)=>a+b,0)/ratingsStr.length : null;

    return {
      total: analyses.length,
      avgScore: Math.round(totalScore / analyses.length),
      avgRating,
      positive: pos, neutral: neu, negative: neg,
      topThemes,
      highRiskCount: riskProfiles.length,
      highRiskReviewIds: riskProfiles,
    };
  };

  const getHeatmapData = () => {
    // Groups sentiment by Day of Week for charting
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const map = { Sun: [], Mon: [], Tue: [], Wed: [], Thu: [], Fri: [], Sat: [] };
    
    analyses.forEach(a => {
      const review = reviews.find(r => r.id === a.reviewId);
      if (review && review.reviewDate) {
        const d = new Date(review.reviewDate).getDay();
        map[days[d]].push(a.sentimentScore);
      }
    });

    return days.map(day => {
      const scores = map[day];
      return {
        day,
        avgScore: scores.length ? Math.round(scores.reduce((sum, s)=>sum+s,0)/scores.length) : null,
        volume: scores.length
      };
    });
  };

  const getTrendData = () => {
    // Groups sentiment by date for time-series charting
    const dateMap = {};

    analyses.forEach(a => {
      const review = reviews.find(r => r.id === a.reviewId);
      if (review && review.reviewDate) {
        const dateKey = review.reviewDate;
        if (!dateMap[dateKey]) {
          dateMap[dateKey] = { date: dateKey, scores: [], positive: 0, neutral: 0, negative: 0, total: 0 };
        }
        dateMap[dateKey].scores.push(a.sentimentScore || 50);
        dateMap[dateKey].total++;
        if (a.sentimentLabel === 'positive') dateMap[dateKey].positive++;
        else if (a.sentimentLabel === 'negative') dateMap[dateKey].negative++;
        else dateMap[dateKey].neutral++;
      }
    });

    return Object.values(dateMap)
      .map(d => ({
        ...d,
        score: d.scores.length ? Math.round(d.scores.reduce((s, v) => s + v, 0) / d.scores.length) : 0,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  };

  return (
    <ReviewContext.Provider value={{
      reviews, analyses, responses,
      chatHistory, draftQueue, executiveBriefing,
      isAnalyzing, isDrafting, analyzeProgress,
      addReviews, addAnalysis, addResponse,
      addToDraftQueue, resolveDraft,
      addChatMessage, clearChatHistory,
      setExecutiveBriefing, setIsAnalyzing, setIsDrafting, setAnalyzeProgress,
      getStats, getHeatmapData, getTrendData, deleteAllData
    }}>
      {children}
    </ReviewContext.Provider>
  );
}

export const useReviews = () => useContext(ReviewContext);
