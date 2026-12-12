// Frontend API Client for ReviewIQ Backend
// Drop-in replacement for localStorage-based context

// Same-origin by default: Express serves the built app and /api from one host.
// VITE_API_URL only exists for split deployments; dev Vite proxies /api.
const API_BASE = import.meta.env.VITE_API_URL || '/api';

function readCookie(name) {
  const part = document.cookie.split('; ').find(c => c.startsWith(`${name}=`));
  return part ? part.slice(name.length + 1) : '';
}

// Generic fetch wrapper with auth + CSRF
async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('reviewiq_token');
  const csrf = readCookie('csrf');
  const activeBusiness = localStorage.getItem('reviewiq_business_id');
  
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      ...(activeBusiness ? { 'X-Business-Id': activeBusiness } : {}),
      ...options.headers,
    },
    credentials: 'include',
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || `API error: ${res.status}`);
  }

  return res.json();
}

// Auth API
export const authAPI = {
  signup: (data) => apiFetch('/auth/signup', { method: 'POST', body: JSON.stringify(data) }),
  login: (data) => apiFetch('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  logout: () => apiFetch('/auth/logout', { method: 'POST' }),
  me: () => apiFetch('/auth/me'),
  update: (data) => apiFetch('/auth/me', { method: 'PUT', body: JSON.stringify(data) }),
  forgotPassword: (email) => apiFetch('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (token, password) => apiFetch('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, newPassword: password }) }),
  exportData: () => apiFetch('/auth/export'),
  deleteAccount: (password) => apiFetch('/auth/account', { method: 'DELETE', body: JSON.stringify({ password }) }),
};

// Reviews API
export const reviewsAPI = {
  list: () => apiFetch('/reviews'),
  add: (reviews) => apiFetch('/reviews', { method: 'POST', body: JSON.stringify({ reviews }) }),
  delete: (id) => apiFetch(`/reviews/${id}`, { method: 'DELETE' }),
  deleteAll: () => apiFetch('/reviews', { method: 'DELETE' }),
};

// Analyses API
export const analysesAPI = {
  list: () => apiFetch('/analyses'),
  add: (analysis) => apiFetch('/analyses', { method: 'POST', body: JSON.stringify(analysis) }),
  bulkAdd: (analyses) => apiFetch('/analyses/bulk', { method: 'POST', body: JSON.stringify({ analyses }) }),
};

// Gemini API (proxied through backend)
export const geminiAPI = {
  analyze: (reviews, industry) => apiFetch('/gemini/analyze', { method: 'POST', body: JSON.stringify({ reviews, industry }) }),
  briefing: (stats, recentReviews) => apiFetch('/gemini/briefing', { method: 'POST', body: JSON.stringify({ stats, recentReviews }) }),
  draft: (data) => apiFetch('/gemini/draft', { method: 'POST', body: JSON.stringify(data) }),
  chat: (data) => apiFetch('/gemini/chat', { method: 'POST', body: JSON.stringify(data) }),
  custom: (data) => apiFetch('/gemini/custom', { method: 'POST', body: JSON.stringify(data) }),
  recommendations: (stats, negativeReviews) => apiFetch('/gemini/recommendations', { method: 'POST', body: JSON.stringify({ stats, negativeReviews }) }),
  testKey: () => apiFetch('/gemini/test-key', { method: 'POST' }),
};

// Businesses API (multi-tenancy)
export const businessesAPI = {
  list: () => apiFetch('/businesses'),
  create: (data) => apiFetch('/businesses', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => apiFetch(`/businesses/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id) => apiFetch(`/businesses/${id}`, { method: 'DELETE' }),
  getMembers: (id) => apiFetch(`/businesses/${id}/members`),
  invite: (id, email, role) => apiFetch(`/businesses/${id}/invite`, { method: 'POST', body: JSON.stringify({ email, role }) }),
  updateMemberRole: (id, userId, role) => apiFetch(`/businesses/${id}/members/${userId}`, { method: 'PUT', body: JSON.stringify({ role }) }),
  removeMember: (id, userId) => apiFetch(`/businesses/${id}/members/${userId}`, { method: 'DELETE' }),
  loadSample: (id, type) => apiFetch(`/businesses/${id}/sample`, { method: 'POST', body: JSON.stringify({ type }) }),
  removeSample: (id) => apiFetch(`/businesses/${id}/sample`, { method: 'DELETE' }),
};

// Feedback API
export const feedbackAPI = {
  send: (data) => apiFetch('/feedback', { method: 'POST', body: JSON.stringify(data) }),
};

// Cause engine
export const causesAPI = {
  home: (businessId) => apiFetch(`/businesses/${businessId}/home`),
  list: (businessId, windowDays = 30) => apiFetch(`/businesses/${businessId}/causes?window=${windowDays}`),
  detail: (businessId, aspect, windowDays = 30) => apiFetch(`/businesses/${businessId}/causes/${aspect}?window=${windowDays}`),
  analyze: (businessId) => apiFetch(`/businesses/${businessId}/analyze`, { method: 'POST', body: '{}' }),
  job: (jobId) => apiFetch(`/jobs/${jobId}`),
  generateFixes: (businessId, aspect) => apiFetch(`/businesses/${businessId}/causes/${aspect}/fixes`, { method: 'POST', body: '{}' }),
  setFixStatus: (businessId, fixId, status) => apiFetch(`/businesses/${businessId}/fixes/${fixId}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  fixImpact: (businessId, fixId) => apiFetch(`/businesses/${businessId}/fixes/${fixId}/impact`),
  usage: (businessId) => apiFetch(`/businesses/${businessId}/usage`),
  digestPreview: (businessId) => apiFetch(`/businesses/${businessId}/digest/preview`, { method: 'POST', body: '{}' }),
};

// Persistent reply drafts
export const repliesAPI = {
  draft: (reviewId, tone) => apiFetch(`/reviews/${reviewId}/replies`, { method: 'POST', body: JSON.stringify({ tone }) }),
  list: (businessId) => apiFetch(`/businesses/${businessId}/replies`),
  update: (replyId, data) => apiFetch(`/replies/${replyId}`, { method: 'PATCH', body: JSON.stringify(data) }),
};

// Sync API (review auto-pull from Google/Yelp)
export const syncAPI = {
  getConfig: () => apiFetch('/sync/config'),
  saveConfig: (data) => apiFetch('/sync/config', { method: 'POST', body: JSON.stringify(data) }),
  toggle: (businessId) => apiFetch(`/sync/config/${businessId}/toggle`, { method: 'PUT' }),
  deleteConfig: (businessId) => apiFetch(`/sync/config/${businessId}`, { method: 'DELETE' }),
  trigger: (businessId) => apiFetch('/sync/trigger', { method: 'POST', body: JSON.stringify({ businessId }) }),
};

// Briefings API (scheduled executive briefings via email)
export const briefingsAPI = {
  getConfig: () => apiFetch('/briefings/config'),
  saveConfig: (data) => apiFetch('/briefings/config', { method: 'POST', body: JSON.stringify(data) }),
  trigger: (businessId) => apiFetch('/briefings/trigger', { method: 'POST', body: JSON.stringify({ businessId }) }),
};

// Alerts API (sentiment alert webhooks + email)
export const alertsAPI = {
  getConfig: () => apiFetch('/alerts/config'),
  saveConfig: (data) => apiFetch('/alerts/config', { method: 'POST', body: JSON.stringify(data) }),
};

// Notifications API (in-app feed)
export const notificationsAPI = {
  list: () => apiFetch('/notifications'),
  unread: () => apiFetch('/notifications/unread'),
  markRead: (id) => apiFetch(`/notifications/${id}/read`, { method: 'PUT' }),
  markAllRead: () => apiFetch('/notifications/read-all', { method: 'PUT' }),
};
