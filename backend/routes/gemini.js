import { Router } from 'express';
import { authenticate } from './auth.js';
import { validateBody } from '../middleware/validate.js';
import { schemas } from '../schemas.js';
import { callGemini, cleanJSON } from '../services/geminiClient.js';

const router = Router();

// Agent 1: Batch Analysis
router.post('/analyze', authenticate, validateBody(schemas.geminiAnalyze), async (req, res) => {
  try {
    const { reviews, industry } = req.body;
    if (!Array.isArray(reviews) || reviews.length === 0) {
      return res.status(400).json({ error: 'Reviews array required' });
    }

    const prompt = `
    Analyze these ${reviews.length} customer reviews for a ${industry || 'general'} business.
    Return STRICTLY a JSON object with a key "analyses" containing an array of objects.
    For each review, provide:
    - sentimentScore: number 0-100
    - sentimentLabel: "positive", "neutral", or "negative"
    - themes: array of 1-3 specific topics
    - emotions: array of 1-3 emotions

    Reviews:
    ${reviews.map((r, i) => `[REVIEW ${i}]: ${r.rawText || r}`).join('\n\n')}
    `;

    const rawRes = await callGemini(prompt, "You are an expert data analyst. Return JSON only.");
    const parsed = cleanJSON(rawRes);
    
    res.json({ analyses: parsed.analyses || [] });
  } catch (err) {
    console.error('Analyze error:', err);
    res.status(500).json({ error: 'Analysis failed: ' + err.message });
  }
});

// Agent 2: Executive Briefing
router.post('/briefing', authenticate, validateBody(schemas.geminiBriefing), async (req, res) => {
  try {
    const { stats, recentReviews } = req.body;

    const prompt = `
    Generate a 2-3 sentence "Daily Executive Briefing" for a business owner.
    Be concise, punchy, and actionable.
    Start with "Good morning/afternoon/evening,". State overall health. Highlight one warning or praise. Suggest one action.

    Stats: ${stats.total} reviews. Avg Score: ${stats.avgScore}/100. ${stats.negative} negative.
    Top Themes: ${stats.topThemes?.map(t => t.name).join(', ')}.
    Recent: ${recentReviews?.slice(0, 3).map(r => `"${r}"`).join(' | ')}
    `;

    const text = await callGemini(prompt, "You are a brilliant C-suite Chief of Staff.");
    res.json({ briefing: text.trim() });
  } catch {
    res.status(500).json({ error: 'Briefing failed' });
  }
});

// Agent 3: Response Drafter
router.post('/draft', authenticate, validateBody(schemas.geminiDraft), async (req, res) => {
  try {
    const { reviewText, tone, businessName } = req.body;

    const prompt = `
    Write a ${tone || 'Professional'} response to this customer review for ${businessName || 'the business'}.
    Keep it under 3 sentences. If bad, apologize and offer to make it right. If good, express gratitude.

    Review: "${reviewText}"
    `;

    const text = await callGemini(prompt, "You are an expert customer success communication agent.");
    res.json({ draft: text.trim() });
  } catch {
    res.status(500).json({ error: 'Drafting failed' });
  }
});

// Agent 4: Oracle Chat
router.post('/chat', authenticate, validateBody(schemas.geminiChat), async (req, res) => {
  try {
    const { query, reviews, chatHistory } = req.body;

    const contextData = (reviews || []).slice(-30).map(r => `[#${r.id || '?'}] Review: ${r.rawText || r.text || r}`).join('\n\n');
    const historyStr = (chatHistory || []).slice(-4).map(m => `${m.role.toUpperCase()}: ${m.text}`).join('\n');

    const prompt = `
    You are the AI assistant for ReviewIQ. Answer based ONLY on the provided reviews.
    Cite the reviews you use like [#123]. If the reviews do not answer the question, say so plainly.
    Be insightful, analytical, and professional.

    Context Reviews:
    ${contextData}

    Recent Chat:
    ${historyStr}

    User Query: ${query}
    `;

    const res_text = await callGemini(prompt, "You are a brilliant data analyst specializing in customer feedback.");
    res.json({ response: res_text.trim() });
  } catch (err) {
    res.status(500).json({ error: 'Oracle unavailable: ' + err.message });
  }
});

// Agent 5: Custom Analysis
router.post('/custom', authenticate, validateBody(schemas.geminiCustom), async (req, res) => {
  try {
    const { reviewText, template, industry } = req.body;

    const prompt = `
    Analyze this review for a ${industry || 'general'} business using this template:
    "${template}"

    Review: "${reviewText}"

    Return JSON with: summary, score (0-100), findings (array), recommendations (array)
    `;

    const rawRes = await callGemini(prompt, "You are an expert business analyst. Return JSON only.");
    const parsed = cleanJSON(rawRes);
    res.json({ result: parsed });
  } catch {
    res.status(500).json({ error: 'Custom analysis failed' });
  }
});

// Agent 6: Action Plan — prescriptive to-dos from negative feedback
router.post('/recommendations', authenticate, validateBody(schemas.geminiRecommendations), async (req, res) => {
  try {
    const { stats, negativeReviews } = req.body;
    if (!Array.isArray(negativeReviews)) {
      return res.status(400).json({ error: 'negativeReviews array required' });
    }

    const prompt = `
    You are a business improvement consultant. Based on these stats and negative customer reviews,
    produce exactly 3-5 concrete, specific action items the owner should do this week.
    Return STRICTLY a JSON object: { "recommendations": [{ "title": "...", "detail": "...", "impact": "high|medium|low" }] }
    Titles under 8 words. Details under 25 words. Reference actual complaints, not generic advice.

    Stats: ${stats?.total || 0} reviews, avg ${stats?.avgScore || 'N/A'}/100, top themes: ${stats?.topThemes?.map(t => t.name).join(', ') || 'none'}.

    Negative reviews:
    ${negativeReviews.slice(0, 15).map((r, i) => `${i + 1}. "${(r.rawText || r).substring(0, 200)}"`).join('\n')}
    `;

    const rawRes = await callGemini(prompt, 'You are an expert business consultant. Return JSON only.');
    const parsed = cleanJSON(rawRes);
    res.json({ recommendations: parsed.recommendations || [] });
  } catch (err) {
    console.error('Recommendations error:', err);
    res.status(500).json({ error: 'Failed to generate recommendations' });
  }
});

// Test API key
router.post('/test-key', authenticate, async (req, res) => {
  try {
    await callGemini("Reply 'pong' if you hear me.");
    res.json({ valid: true });
  } catch (err) {
    res.json({ valid: false, error: err.message });
  }
});

export default router;
