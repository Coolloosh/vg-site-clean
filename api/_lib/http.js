// Small helpers shared by the serverless functions.

export const DEFAULT_SITE_URL = 'https://www.vanyllagodzylla.com';

/** Canonical site origin (no trailing slash) from SITE_URL, falling back to production. */
export function getSiteUrl(env = process.env) {
  const raw = (env.SITE_URL || '').trim();
  if (raw) {
    try {
      const url = new URL(raw);
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        return url.origin;
      }
    } catch {
      // fall through to default
    }
    console.error('SITE_URL is not a valid absolute URL; using default.');
  }
  return DEFAULT_SITE_URL;
}

/** Vercel parses JSON bodies into req.body; tolerate string/Buffer/undefined too. */
export function getJsonBody(req) {
  const { body } = req;
  if (body == null || body === '') return {};
  if (typeof body === 'object' && !Buffer.isBuffer(body)) return body;
  try {
    return JSON.parse(Buffer.isBuffer(body) ? body.toString('utf8') : body);
  } catch {
    return null;
  }
}

export function getClientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.headers?.['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
}

/** fetch with a hard timeout (Node 18+ global fetch / AbortSignal.timeout). */
export function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
}
