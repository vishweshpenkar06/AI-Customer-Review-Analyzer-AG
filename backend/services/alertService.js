import nodemailer from 'nodemailer';
import { pool } from '../db.js';

const transporter = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    })
  : null;

// Check a new analysis against alert thresholds — called after each analysis is stored
export async function checkAlert(businessId, analysis) {
  if (!analysis || analysis.sentiment_score === undefined) return;

  const { rows: configs } = await pool.query(
    'SELECT * FROM alert_config WHERE business_id = $1 AND enabled = 1',
    [businessId]
  );
  if (!configs.length) return;

  const cfg = configs[0];
  if (analysis.sentiment_score > cfg.threshold_score) return;

  // Debounce: don't re-alert within 1 hour for the same business
  if (cfg.last_triggered_at) {
    const last = new Date(cfg.last_triggered_at);
    if (Date.now() - last.getTime() < 60 * 60 * 1000) return;
  }

  const { rows: biz } = await pool.query(
    `SELECT b.name, u.email FROM businesses b
     JOIN users u ON b.owner_id = u.id
     WHERE b.id = $1`, [businessId]
  );
  if (!biz.length) return;

  const subject = `⚠️ Negative review alert — ${biz[0].name}`;

  // Fire webhook
  if (cfg.webhook_url) {
    try {
      await fetch(cfg.webhook_url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'negative_review',
          business: biz[0].name,
          businessId,
          sentimentScore: analysis.sentiment_score,
          sentimentLabel: analysis.sentiment_label,
          reviewId: analysis.review_id,
          timestamp: new Date().toISOString(),
        }),
      });
    } catch (err) {
      console.error(JSON.stringify({ timestamp: new Date().toISOString(), level: 'error', message: 'Webhook failed', businessId, error: err.message }));
    }
  }

  // Send email
  const emailTo = cfg.email_to || biz[0].email;
  if (transporter && emailTo) {
    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || 'ReviewIQ <alerts@reviewiq.app>',
        to: emailTo,
        subject,
        html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px">
          <h2 style="color:#ef4444">⚠️ Negative Review Alert</h2>
          <p style="color:#64748b;font-size:14px">${biz[0].name}</p>
          <div style="background:#fef2f2;border-radius:8px;padding:16px;margin:16px 0;border:1px solid #fecaca">
            <p style="margin:0;font-weight:600;color:#dc2626">Sentiment Score: ${analysis.sentiment_score}/100 (${analysis.sentiment_label})</p>
          </div>
          <p style="color:#475569">A new review has been flagged as strongly negative. Review and respond quickly to protect your reputation.</p>
          <p style="color:#94a3b8;font-size:12px">ReviewIQ Sentiment Alerts</p>
        </div>`,
      });
    } catch (err) {
      console.error(JSON.stringify({ timestamp: new Date().toISOString(), level: 'error', message: 'Alert email failed', businessId, error: err.message }));
    }
  }

  await pool.query(
    'UPDATE alert_config SET last_triggered_at = datetime("now"), updated_at = datetime("now") WHERE id = $1',
    [cfg.id]
  );

  // In-app notification
  await pool.query(
    'INSERT INTO notifications (business_id, type, title, body) VALUES ($1, $2, $3, $4)',
    [businessId, 'alert', subject, `Sentiment score ${analysis.sentiment_score}/100 (${analysis.sentiment_label}). Review ID: ${analysis.review_id}`]
  );
}
