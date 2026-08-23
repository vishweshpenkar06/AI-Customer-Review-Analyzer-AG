import nodemailer from 'nodemailer';
import { pool } from '../db.js';
import { callGemini } from './geminiClient.js';

const transporter = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    })
  : null;

// ponytail: generate briefing text via backend Gemini proxy
async function generateBriefingText(businessId) {
  const { rows: reviews } = await pool.query(
    'SELECT raw_text, star_rating FROM reviews WHERE business_id = $1 ORDER BY created_at DESC LIMIT 50',
    [businessId]
  );
  if (!reviews.length) return null;

  const { rows: analyses } = await pool.query(
    'SELECT sentiment_score, sentiment_label, themes FROM ai_analyses WHERE business_id = $1',
    [businessId]
  );

  let totalScore = 0, pos = 0, neg = 0;
  const themeCounts = {};
  analyses.forEach(a => {
    totalScore += (a.sentiment_score || 50);
    if (a.sentiment_label === 'positive') pos++;
    else if (a.sentiment_label === 'negative') neg++;
    try { JSON.parse(a.themes || '[]').forEach(t => { themeCounts[t] = (themeCounts[t] || 0) + 1; }); } catch { /* skip */ }
  });
  const avgScore = analyses.length ? Math.round(totalScore / analyses.length) : 50;
  const topThemes = Object.entries(themeCounts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name]) => name);

  // Try Gemini directly (shared client — the HTTP proxy route requires auth cookies)
  try {
    const briefing = await callGemini(
      `Generate a 2-3 sentence "Daily Executive Briefing" for a business owner.
Be concise, punchy, and actionable.
Start with "Good morning/afternoon/evening,". State overall health. Highlight one warning or praise. Suggest one action.

Stats: ${analyses.length} reviews. Avg Score: ${avgScore}/100. ${neg} negative.
Top Themes: ${topThemes.join(', ')}.
Recent: ${reviews.slice(0, 3).map(r => `"${r.raw_text}"`).join(' | ')}`,
      'You are a brilliant C-suite Chief of Staff.'
    );
    if (briefing) return briefing.trim();
  } catch { /* fallback to local summary */ }

  // Fallback: generate summary without AI
  const health = avgScore >= 70 ? 'Healthy' : avgScore >= 40 ? 'Needs Attention' : 'Critical';
  return `Overall health: ${health} (${avgScore}/100). ${pos} positive, ${neg} negative reviews. Top themes: ${topThemes.join(', ') || 'none'}.`;
}

async function sendEmail(to, subject, html) {
  if (!transporter) {
    console.log(JSON.stringify({ timestamp: new Date().toISOString(), level: 'info', message: 'Briefing email (no SMTP configured)', to, subject }));
    return false;
  }
  await transporter.sendMail({ from: process.env.SMTP_FROM || 'ReviewIQ <briefings@reviewiq.app>', to, subject, html });
  return true;
}

// Run briefings for all enabled businesses (or one, when scoped) — called by cron + manual trigger
export async function runBriefings(businessId = null) {
  const { rows: configs } = await pool.query(
    businessId
      ? 'SELECT * FROM briefing_config WHERE enabled = 1 AND business_id = $1'
      : 'SELECT * FROM briefing_config WHERE enabled = 1',
    businessId ? [businessId] : []
  );
  const results = [];
  for (const cfg of configs) {
    const now = new Date();
    const [hours, minutes] = cfg.time_of_day.split(':').map(Number);
    const scheduledMinutes = hours * 60 + minutes;
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    // Check if within 5-minute window
    if (Math.abs(currentMinutes - scheduledMinutes) > 5) continue;

    // Check frequency
    if (cfg.frequency === 'daily') {
      if (cfg.last_sent_at) {
        const last = new Date(cfg.last_sent_at);
        if (last.toDateString() === now.toDateString()) continue;
      }
    } else if (cfg.frequency === 'weekly') {
      if (cfg.last_sent_at) {
        const last = new Date(cfg.last_sent_at);
        const daysDiff = Math.floor((now - last) / (7 * 24 * 60 * 60 * 1000));
        if (daysDiff < 1 || now.getDay() !== cfg.day_of_week) continue;
      } else if (now.getDay() !== cfg.day_of_week) {
        continue;
      }
    }

    try {
      const text = await generateBriefingText(cfg.business_id);
      if (!text) continue;

      // Get business owner email
      const { rows: biz } = await pool.query(
        `SELECT u.email, b.name FROM businesses b
         JOIN users u ON b.owner_id = u.id
         WHERE b.id = $1`, [cfg.business_id]
      );
      if (!biz.length) continue;

      const emailTo = cfg.email_to || biz[0].email;
      const subject = `ReviewIQ Briefing — ${biz[0].name}`;
      const html = `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px">
        <h2 style="color:#6366f1">Daily Executive Briefing</h2>
        <p style="color:#64748b;font-size:14px">${biz[0].name}</p>
        <div style="background:#f8fafc;border-radius:8px;padding:16px;margin:16px 0;border:1px solid #e2e8f0">
          <p style="margin:0;line-height:1.6">${text}</p>
        </div>
        <p style="color:#94a3b8;font-size:12px">Generated by ReviewIQ</p>
      </div>`;

      await sendEmail(emailTo, subject, html);

      await pool.query(
        "UPDATE briefing_config SET last_sent_at = datetime('now'), updated_at = datetime('now') WHERE id = $1",
        [cfg.id]
      );
      results.push({ businessId: cfg.business_id, sent: true, email: emailTo });
    } catch (err) {
      console.error(JSON.stringify({ timestamp: new Date().toISOString(), level: 'error', message: 'Briefing failed', businessId: cfg.business_id, error: err.message }));
      results.push({ businessId: cfg.business_id, sent: false, error: err.message });
    }
  }
  return results;
}
