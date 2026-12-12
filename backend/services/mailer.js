import nodemailer from 'nodemailer';

// Single email entry point. Priority: Resend (free tier, when RESEND_API_KEY
// is set) -> SMTP (when SMTP_HOST is set) -> log-only (no provider configured).
let transporter = null;
let transporterChecked = false;

function getTransporter() {
  if (transporterChecked) return transporter;
  transporterChecked = true;
  transporter = process.env.SMTP_HOST
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      })
    : null;
  return transporter;
}

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST);
}

export async function sendEmail({ to, subject, html, from }) {
  const fromAddress = from
    || process.env.MAIL_FROM
    || process.env.SMTP_FROM
    || 'ReviewIQ <briefings@reviewiq.dev>';

  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: fromAddress, to: [to], subject, html }),
    });
    if (!res.ok) throw new Error(`Resend error: ${res.status}`);
    return true;
  }

  const transport = getTransporter();
  if (!transport) {
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(), level: 'info',
      message: 'Email skipped (no provider configured)', to, subject,
    }));
    return false;
  }

  await transport.sendMail({ from: fromAddress, to, subject, html });
  return true;
}
