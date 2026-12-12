// Updated ReviewContext with API integration
import { createContext, useContext, useState, useEffect } from 'react';
import { reviewsAPI, analysesAPI } from '../services/api';
import { useAuth } from './AuthContext';

const ReviewContext = createContext();

export function ReviewProvider({ children }) {
  const { user } = useAuth();
  
  const [reviews, setReviews] = useState([]);
  const [analyses, setAnalyses] = useState([]);
  const [responses, setResponses] = useState([]);
  const [chatHistory, setChatHistory] = useState([]);
  const [draftQueue, setDraftQueue] = useState([]);
  
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState({ current: 0, total: 0 });
  const [executiveBriefing, setExecutiveBriefing] = useState('');
  const [isDrafting, setIsDrafting] = useState(false);

  useEffect(() => {
    if (!user) {
      // Logging out must not leave the previous account's data in memory.
      setReviews([]);
      setAnalyses([]);
      setResponses([]);
      setChatHistory([]);
      setDraftQueue([]);
      setExecutiveBriefing('');
      return;
    }
    
    async function loadData() {
      try {
        const [reviewsRes, analysesRes] = await Promise.all([
          reviewsAPI.list(),
          analysesAPI.list()
        ]);
        setReviews(reviewsRes.reviews || []);
        setAnalyses(analysesRes.analyses || []);
      } catch (err) {
        console.error('Failed to load data:', err);
      }
    }
    
    loadData();
  }, [user]);

  const addReviews = async (newReviews) => {
    const { reviews: added } = await reviewsAPI.add(newReviews);
    setReviews(prev => [...prev, ...added]);
    return added;
  };

  const addAnalysis = async (analysis) => {
    const { analysis: saved } = await analysesAPI.add(analysis);
    setAnalyses(prev => {
      const filtered = prev.filter(a => a.reviewId !== saved.reviewId);
      return [...filtered, saved];
    });
  };

  const addResponse = (response) => {
    setResponses(prev => [...prev, { ...response, id: crypto.randomUUID(), createdAt: Date.now() }]);
  };

  const addToDraftQueue = (draft) => {
    setDraftQueue(prev => [...prev, { ...draft, id: crypto.randomUUID(), generatedAt: Date.now(), status: 'pending' }]);
  };

  const resolveDraft = (draftId) => {
    setDraftQueue(prev => prev.filter(d => d.id !== draftId));
  };

  const addChatMessage = (role, text) => {
    setChatHistory(prev => [...prev, { role, text, timestamp: Date.now() }]);
  };

  const clearChatHistory = () => setChatHistory([]);

  const deleteAllData = async () => {
    await reviewsAPI.deleteAll();
    setReviews([]);
    setAnalyses([]);
    setResponses([]);
    setChatHistory([]);
    setDraftQueue([]);
    setExecutiveBriefing('');
  };

  const getStats = () => {
    if (!reviews.length) return null;
    const scoredIds = new Set(analyses.map(a => a.reviewId));
    const validReviews = reviews.filter(r => scoredIds.has(r.id));
    if (!validReviews.length) return null;

    let totalScore = 0;
    let pos = 0, neu = 0, neg = 0;
    const themeCounts = {};
    const riskProfiles = [];

    analyses.forEach(a => {
      totalScore += (a.sentimentScore || 50);
      if (a.sentimentLabel === 'positive') pos++;
      else if (a.sentimentLabel === 'negative') {
        neg++;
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
      .slice(0, 10);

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
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const map = { Sun: [], Mon: [], Tue: [], Wed: [], Thu: [], Fri: [], Sat: [] };
    const reviewById = new Map(reviews.map(r => [r.id, r]));
    
    analyses.forEach(a => {
      const review = reviewById.get(a.reviewId);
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
    const dateMap = {};
    const reviewById = new Map(reviews.map(r => [r.id, r]));

    analyses.forEach(a => {
      const review = reviewById.get(a.reviewId);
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

// eslint-disable-next-line react-refresh/only-export-components
export const useReviews = () => useContext(ReviewContext);
