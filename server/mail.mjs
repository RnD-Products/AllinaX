// Outgoing email. Live: Resend (RESEND_API_KEY + EMAIL_FROM). On this computer: kept in memory and shown at /dev/mail.
export const outbox = [];
const local = () => !process.env.VERCEL && process.env.NODE_ENV !== 'production';
const service = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
// SIGN_IN_CODES=off lets people in with a password alone, for the time before email is set up. It has to be
// switched on by hand, and stops counting as soon as email works, so losing the email key never weakens sign-in.
export const passwordOnly = () => process.env.SIGN_IN_CODES === 'off' && !service();
export const mailReady = () => !passwordOnly() && (local() || service());

export async function sendMail({ to, subject, heading, text, code }) {
  if (local() && mailReady()) { outbox.unshift({ to, subject, heading, text, code, at: new Date().toISOString() }); outbox.length = Math.min(outbox.length, 50); return; }
  if (!mailReady()) throw new Error('Email is not set up: RESEND_API_KEY and EMAIL_FROM are needed');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#141414"><p style="font-weight:bold">AllinaX</p><h1 style="font-size:24px;font-weight:600">${esc(heading)}</h1><p style="line-height:1.5">${esc(text)}</p>${code ? `<p style="font-size:32px;letter-spacing:8px;font-weight:600;background:#f2f2f0;border-radius:12px;padding:16px 24px;text-align:center">${esc(code)}</p>` : ''}</div>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', signal: AbortSignal.timeout(10000),
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, html, text: `${heading}\n\n${text}${code ? `\n\n${code}` : ''}` }),
  });
  if (!r.ok) throw new Error(`Email was not accepted (${r.status})`);
}
