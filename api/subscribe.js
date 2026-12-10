// api/subscribe.js — fan-club signup → Mailchimp (double opt-in).
// Contract (audit/09 §1): POST {email, firstName?, lastName?, zip?, source?, company /*honeypot*/}
//   → 200 {ok:true} | 400 | 403 | 429 | 500 (not configured) | 502 (Mailchimp error).
// Replaces the Render service (src/fanclub-backend/mailchimp.mjs).
import { fetchWithTimeout, getClientIp, getJsonBody, getSiteUrl } from './_lib/http.js';
import { buildMemberPayload, isValidEmail, mailchimpConfig, subscriberHash } from './_lib/mailchimp.js';

const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 60_000;
const hits = new Map(); // ip -> number[] (timestamps); best effort, per instance

function rateLimited(ip, now = Date.now()) {
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    // Drop stale entries so the map can't grow without bound.
    for (const [key, times] of hits) {
      if (!times.some((t) => now - t < RATE_WINDOW_MS)) hits.delete(key);
    }
  }
  return recent.length > RATE_LIMIT;
}

/** Same-origin only: a browser Origin header must match this deployment's host or SITE_URL. */
function originAllowed(req) {
  const origin = req.headers?.origin;
  if (!origin) return true; // non-browser or same-origin navigation; honeypot + rate limit still apply
  let originHost;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  const requestHost = req.headers['x-forwarded-host'] || req.headers.host;
  if (requestHost && originHost === requestHost) return true;
  const site = new URL(getSiteUrl());
  const apex = site.host.replace(/^www\./, '');
  return originHost === site.host || originHost === apex || originHost === `www.${apex}`;
}

function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  const printable = [...value].filter((ch) => ch.charCodeAt(0) >= 0x20 && ch.charCodeAt(0) !== 0x7f).join('');
  return printable.trim().slice(0, max);
}

function cleanTag(value) {
  return cleanText(value, 40).toLowerCase().replace(/[^a-z0-9 _-]/g, '').trim();
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Vary', 'Origin');

  if (req.method !== 'POST') {
    // No Access-Control-* headers on purpose: cross-origin browsers are refused.
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  if (!originAllowed(req)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const body = getJsonBody(req);
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ error: 'Invalid request.' });
  }

  // Honeypot: bots fill every field. Pretend success, do nothing.
  if (typeof body.company === 'string' && body.company.trim() !== '') {
    return res.status(200).json({ ok: true, success: true });
  }

  if (rateLimited(getClientIp(req))) {
    return res.status(429).json({ error: 'Too many signups from this connection. Please try again in a minute.' });
  }

  const email = cleanText(body.email, 254).toLowerCase();
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  const firstName = cleanText(body.firstName, 50);
  const lastName = cleanText(body.lastName, 50);
  const zipRaw = cleanText(body.zip, 10);
  const zip = /^[A-Za-z0-9 -]{3,10}$/.test(zipRaw) ? zipRaw : '';
  const source = cleanTag(body.source);

  const config = mailchimpConfig();
  if (!config) {
    console.error('subscribe: Mailchimp env (MAILCHIMP_API_KEY / MAILCHIMP_AUDIENCE_ID / MAILCHIMP_SERVER_PREFIX) is not configured.');
    return res.status(500).json({ error: 'Signup is temporarily unavailable. Please try again later.' });
  }

  const hash = subscriberHash(email);
  const headers = { Authorization: config.auth, 'Content-Type': 'application/json' };

  let response;
  try {
    response = await fetchWithTimeout(`${config.base}/members/${hash}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(buildMemberPayload({ email, firstName, lastName, zip })),
    });
  } catch (err) {
    console.error('subscribe: Mailchimp request failed:', err?.message || err);
    return res.status(502).json({ error: 'Signup service is unavailable. Please try again later.' });
  }

  if (!response.ok) {
    let detail = {};
    try {
      detail = await response.json();
    } catch {
      // ignore
    }
    console.error('subscribe: Mailchimp error', response.status, detail?.title || '', detail?.detail || '');
    // Mailchimp rejects fake-looking or permanently deleted addresses with 400.
    if (response.status === 400 && /invalid resource|forgotten email|member in compliance state/i.test(detail?.title || '')) {
      return res.status(400).json({ error: 'That email address could not be subscribed. Please check it or use another one.' });
    }
    return res.status(502).json({ error: 'Signup service is unavailable. Please try again later.' });
  }

  // Tags are best-effort; the PUT member endpoint does not accept them.
  const tags = ['website', source].filter(Boolean).map((name) => ({ name, status: 'active' }));
  try {
    const tagResponse = await fetchWithTimeout(`${config.base}/members/${hash}/tags`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ tags }),
    }, 5000);
    if (!tagResponse.ok) console.warn('subscribe: tagging failed', tagResponse.status);
  } catch (err) {
    console.warn('subscribe: tagging failed', err?.message || err);
  }

  return res.status(200).json({ ok: true, success: true });
}
