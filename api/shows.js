// api/shows.js — upcoming + past shows from a public Google Calendar.
// Contract: audit/09 §1. GET → 200 {shows, source: "calendar"|"static", generatedAt}.
// On missing config or upstream error → 200 {shows: [], source: "static"} and the
// client falls back to the bundled legacy archive.
import { fetchWithTimeout } from './_lib/http.js';
import { normalizeEvents } from './_lib/calendar.js';

const MAX_PAGES = 8;
const PAGE_SIZE = 250;
const DAY_MS = 24 * 60 * 60 * 1000;
const LOOKAHEAD_DAYS = 548; // ~18 months

const CACHE_OK = 's-maxage=300, stale-while-revalidate=86400';
const CACHE_FALLBACK = 's-maxage=60, stale-while-revalidate=600';

function staticResponse(res, reason) {
  if (reason) console.error(`api/shows: falling back to static data — ${reason}`);
  res.setHeader('Cache-Control', CACHE_FALLBACK);
  return res.status(200).json({ shows: [], source: 'static', generatedAt: new Date().toISOString() });
}

async function fetchCalendarEvents({ calendarId, apiKey, timeMin, timeMax }) {
  const items = [];
  let calendarTimeZone = '';
  let pageToken;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const params = new URLSearchParams({
      key: apiKey,
      timeMin,
      timeMax,
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: String(PAGE_SIZE),
    });
    if (pageToken) params.set('pageToken', pageToken);
    const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params}`;
    const response = await fetchWithTimeout(url, {}, 8000);
    if (!response.ok) {
      let message = '';
      try {
        message = (await response.json())?.error?.message || '';
      } catch {
        // ignore
      }
      throw new Error(`Google Calendar HTTP ${response.status} ${message}`.trim());
    }
    const payload = await response.json();
    calendarTimeZone = payload.timeZone || calendarTimeZone;
    items.push(...(payload.items || []));
    pageToken = payload.nextPageToken;
    if (!pageToken) break;
  }
  if (pageToken) console.warn(`api/shows: stopped after ${MAX_PAGES} pages; older events omitted.`);
  return { items, calendarTimeZone };
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const calendarId = process.env.GOOGLE_CALENDAR_ID;
  const apiKey = process.env.GOOGLE_API_KEY || process.env.GOOGLE_CALENDAR_API_KEY;
  if (!calendarId || !apiKey) {
    return staticResponse(res, 'GOOGLE_CALENDAR_ID and GOOGLE_API_KEY (or GOOGLE_CALENDAR_API_KEY) are not set');
  }

  const lookbackDays = Number.parseInt(process.env.SHOWS_LOOKBACK_DAYS || '', 10);
  const now = Date.now();
  const timeMin = new Date(now - (Number.isFinite(lookbackDays) && lookbackDays >= 0 ? lookbackDays : 1095) * DAY_MS).toISOString();
  const timeMax = new Date(now + LOOKAHEAD_DAYS * DAY_MS).toISOString();

  try {
    const { items, calendarTimeZone } = await fetchCalendarEvents({ calendarId, apiKey, timeMin, timeMax });
    const shows = normalizeEvents(items, {
      titleTag: process.env.SHOWS_TITLE_TAG || '',
      calendarTimeZone,
    });
    res.setHeader('Cache-Control', CACHE_OK);
    return res.status(200).json({ shows, source: 'calendar', generatedAt: new Date().toISOString() });
  } catch (err) {
    return staticResponse(res, err?.message || String(err));
  }
}
