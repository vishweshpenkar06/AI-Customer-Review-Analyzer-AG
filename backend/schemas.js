import { z } from 'zod';

const email = z.string().trim().email('Invalid email address');
const optStr = max => z.string().max(max).optional();
const optionalEmail = z.union([z.string().email('Invalid email address'), z.literal('')]).optional();

const analysisItem = z.object({
  reviewId: z.string().min(1, 'reviewId is required'),
  sentimentScore: z.number().optional(),
  sentimentLabel: z.string().optional(),
  themes: z.array(z.string()).optional(),
  emotions: z.array(z.string()).optional(),
});

export const schemas = {
  signup: z.object({
    email,
    password: z.string().min(8, 'Password must be at least 8 characters'),
    businessName: optStr(255),
    industry: optStr(100),
    location: optStr(255),
  }),
  login: z.object({
    email: z.string().min(1, 'Email is required'),
    password: z.string().min(1, 'Password is required'),
  }),
  updateMe: z.object({
    businessName: optStr(255),
    industry: optStr(100),
    location: optStr(255),
    onboardingComplete: z.boolean().optional(),
  }),
  forgotPassword: z.object({ email }),
  resetPassword: z.object({
    token: z.string().min(1, 'Token is required'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters'),
  }),
  deleteAccount: z.object({
    password: z.string().min(1, 'Password is required'),
  }),
  businessCreate: z.object({
    name: z.string().trim().min(1, 'Business name is required').max(255),
    industry: optStr(100),
    location: optStr(255),
  }),
  businessUpdate: z.object({
    name: optStr(255),
    industry: optStr(100),
    location: optStr(255),
  }),
  invite: z.object({
    email,
    role: z.enum(['admin', 'member']).optional(),
  }),
  memberRole: z.object({
    role: z.enum(['admin', 'member']),
  }),
  reviewsPost: z.object({
    reviews: z.array(z.looseObject({
      rawText: z.string().max(5000).optional(),
      raw_text: z.string().max(5000).optional(),
    })).min(1, 'Reviews array is required').max(5000),
  }),
  analysis: analysisItem,
  analysesBulk: z.object({
    analyses: z.array(analysisItem).max(5000),
  }),
  syncConfig: z.object({
    businessId: z.string().min(1, 'businessId is required'),
    platform: z.enum(['google', 'yelp']),
    apiKey: z.string().min(1, 'apiKey is required'),
    externalId: z.string().min(1, 'externalId is required'),
    syncIntervalMinutes: z.number().int().positive().optional(),
  }),
  briefingConfig: z.object({
    businessId: z.string().min(1, 'businessId is required'),
    enabled: z.boolean().optional(),
    frequency: z.enum(['daily', 'weekly']).optional(),
    timeOfDay: z.string().regex(/^\d{2}:\d{2}$/, 'timeOfDay must be HH:MM').optional(),
    dayOfWeek: z.number().int().min(0).max(6).optional(),
    emailTo: optionalEmail,
  }),
  alertConfig: z.object({
    businessId: z.string().min(1, 'businessId is required'),
    enabled: z.boolean().optional(),
    thresholdScore: z.number().min(0).max(100).optional(),
    webhookUrl: z.union([z.string().url('webhookUrl must be a valid URL'), z.literal('')]).optional(),
    emailTo: optionalEmail,
  }),
  geminiAnalyze: z.object({
    reviews: z.array(z.union([z.string(), z.looseObject({ rawText: z.string().optional() })])).min(1, 'Reviews array required'),
    industry: optStr(100),
  }),
  geminiBriefing: z.object({
    stats: z.looseObject({}),
    recentReviews: z.array(z.string()).optional(),
  }),
  geminiDraft: z.object({
    reviewText: z.string().min(1, 'reviewText is required'),
    tone: optStr(50),
    businessName: optStr(255),
    industry: optStr(100),
  }),
  geminiChat: z.object({
    query: z.string().min(1, 'query is required'),
    reviews: z.array(z.any()).optional(),
    chatHistory: z.array(z.any()).optional(),
  }),
  geminiCustom: z.object({
    reviewText: z.string().min(1, 'reviewText is required'),
    template: z.string().min(1, 'template is required'),
    industry: optStr(100),
  }),
  geminiRecommendations: z.object({
    stats: z.looseObject({}).optional(),
    negativeReviews: z.array(z.any()),
  }),
  hfChat: z.object({
    model: z.string().min(1, 'model is required'),
    messages: z.array(z.any()).min(1, 'messages are required'),
    temperature: z.number().optional(),
    max_tokens: z.number().optional(),
    systemPrompt: z.string().optional(),
  }),
  feedback: z.object({
    type: z.enum(['general', 'bug', 'idea', 'confusing']).optional(),
    message: z.string().trim().min(1, 'Feedback message is required').max(2000),
    contact: optStr(255),
  }),
};
