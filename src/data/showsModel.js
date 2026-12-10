// Pure show-model helpers (no React, no DOM, no fetch). Safe to import from Node scripts.
//
// Show shape (audit/09 §1), plus optional legacy fields:
//   { id, slug, title, venue, city, region, address|null, date /*ISO*/, allDay, timezone,
//     ticketUrl|null, posterUrl|null, album|null, videos: string[], setlist: string[],
//     notes, free, soldOut, age21, private, source: "calendar"|"legacy",
//     // optional (legacy archive / merge):
//     aliases?: string[], legacyGallery?: {folder, count}|null, hero?: string|null,
//     heroImages?: string[], poster?: string|null, pageTitle?: string|null, ticketNote?: string|null,
//     legacyKey?: string, mergedFrom?: string[] }

export const DEFAULT_TIMEZONE = 'America/New_York';

const MONTHS = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7,
  august: 8, september: 9, october: 10, november: 11, december: 12,
};

const pad2 = (n) => String(n).padStart(2, '0');
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function slugify(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** "May 10, 2025" | "2025-05-10" | ISO → "2025-05-10" (calendar day as written). null if unparseable. */
export function parseLegacyDate(value) {
  if (!value) return null;
  const str = String(value).trim();
  if (DATE_ONLY_RE.test(str)) return isValidDay(str) ? str : null;
  const m = str.match(/^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m) {
    const month = MONTHS[m[1].toLowerCase()];
    if (!month) return null;
    const day = `${m[3]}-${pad2(month)}-${pad2(Number(m[2]))}`;
    return isValidDay(day) ? day : null;
  }
  return null;
}

function isValidDay(day) {
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day;
}

const dayFormatters = new Map();
/** Calendar day (YYYY-MM-DD) of an instant in a time zone. */
export function dayKeyInZone(instant, timeZone = DEFAULT_TIMEZONE) {
  const d = instant instanceof Date ? instant : new Date(instant);
  if (Number.isNaN(d.getTime())) return null;
  let fmt = dayFormatters.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
    dayFormatters.set(timeZone, fmt);
  }
  const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/**
 * The local calendar day a show happens on, in the show's timezone (default ET).
 * All-day / date-only shows use the date as written (no timezone shift).
 */
export function showDayKey(show, timeZone = DEFAULT_TIMEZONE) {
  if (!show || !show.date) return null;
  const str = String(show.date);
  if (DATE_ONLY_RE.test(str)) return isValidDay(str) ? str : null;
  if (show.allDay && /^\d{4}-\d{2}-\d{2}T/.test(str)) {
    // All-day events serialized as midnight: the date part is the calendar day.
    const day = str.slice(0, 10);
    return isValidDay(day) ? day : null;
  }
  return dayKeyInZone(str, show.timezone || timeZone);
}

function showTimestamp(show) {
  const t = Date.parse(show?.date);
  return Number.isNaN(t) ? 0 : t;
}

/** "Newark, DE" → { city: "Newark", region: "DE" } */
export function splitCityRegion(text) {
  if (!text) return { city: '', region: '' };
  const parts = String(text).split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 1) return { city: parts[0], region: '' };
  return { city: parts.slice(0, -1).join(', '), region: parts[parts.length - 1] };
}

/** Derive {folder, count} from a legacy photos array like ["/DP1129PHOTOS/Image01.webp", …]. */
export function legacyGalleryFromPhotos(photos) {
  if (!Array.isArray(photos) || photos.length === 0) return null;
  const first = photos.find((p) => typeof p === 'string' && p.trim());
  if (!first) return null;
  const folder = first.replace(/^\//, '').split('/')[0];
  if (!folder || folder === first.replace(/^\//, '')) return null;
  return { folder, count: photos.length };
}

const withLeadingSlash = (p) => (p ? (/^(https?:)?\/\//.test(p) || p.startsWith('/') ? p : `/${p}`) : null);

/**
 * Normalize one legacy record into the Show shape.
 * Accepts either a videoData entry (`{ key, ...showData[key] }`) or a Showsdata entry
 * (`{ slug, date, location, city, notes, poster, ticketNote, ... }`, kind "upcoming").
 */
export function normalizeLegacyShow(raw, { key, slug, kind = 'archive', timezone = DEFAULT_TIMEZONE } = {}) {
  if (!raw) return null;
  const isUpcomingList = kind === 'upcoming';
  const finalSlug = slug || raw.slug || key;
  const date = parseLegacyDate(raw.date);

  let title; let venue; let cityText;
  if (isUpcomingList) {
    title = raw.location || '';
    venue = raw.location || '';
    cityText = raw.city || '';
  } else {
    title = raw.title || '';
    venue = (raw.title || '').replace(/^VG\s+at\s+/i, '').trim();
    cityText = raw.location || '';
  }
  const { city, region } = splitCityRegion(cityText);

  const posterPath = raw.posterMissing
    ? null
    : isUpcomingList
      ? (raw.poster ? `/showposters/${raw.poster}` : null)
      : withLeadingSlash(raw.poster || raw.flyerImage || null);

  const notes = raw.notes || '';
  const ticketNote = raw.ticketNote || null;
  const textBlob = `${notes} ${ticketNote || ''}`;
  const heroImages = Array.isArray(raw.heroImages) ? raw.heroImages.filter(Boolean) : [];

  return {
    id: `legacy:${finalSlug}`,
    slug: finalSlug,
    title,
    venue,
    city,
    region,
    address: null,
    date,
    allDay: true,
    timezone,
    ticketUrl: raw.ticketLink || raw.ticketUrl || null,
    posterUrl: posterPath,
    album: null,
    videos: Array.isArray(raw.videos) ? raw.videos.filter((v) => typeof v === 'string' && v) : [],
    setlist: Array.isArray(raw.setlist)
      ? raw.setlist.map((s) => (typeof s === 'string' ? s : s?.title)).filter(Boolean)
      : [],
    notes,
    free: /\bfree\b/i.test(textBlob),
    soldOut: Boolean(raw.soldOut),
    age21: /\b21\s*\+/.test(textBlob),
    private: false,
    source: 'legacy',
    aliases: [],
    legacyKey: key || null,
    legacyGallery: legacyGalleryFromPhotos(raw.photos),
    hero: heroImages[0] || null,
    heroImages,
    poster: posterPath,
    pageTitle: raw.pagetitle || null,
    ticketNote,
  };
}

// ---------------------------------------------------------------------------
// Fuzzy venue matching
const STOP_WORDS = new Set([
  'vg', 'at', 'the', 'live', 'w', 'with', 'and', 'of', 'a', 'in', 'on', 'show', 'presents',
  'vanylla', 'godzylla', 'tavern', 'bar', 'grill', 'pub', 'music',
]);

export function venueTokens(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/['’]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .split(' ')
      .filter((t) => t && !STOP_WORDS.has(t)),
  );
}

/** True when two venue/title strings plausibly name the same place. */
export function venuesMatch(a, b) {
  const A = venueTokens(a);
  const B = venueTokens(b);
  if (!A.size || !B.size) return false;
  let shared = 0;
  for (const t of A) if (B.has(t)) shared += 1;
  return shared / Math.min(A.size, B.size) >= 0.5;
}

function showMatches(a, b) {
  const dayA = showDayKey(a);
  if (!dayA || dayA !== showDayKey(b)) return false;
  return venuesMatch(`${a.venue} ${a.title}`, `${b.venue} ${b.title}`);
}

const isEmpty = (v) => v == null || v === '' || (Array.isArray(v) && v.length === 0);

/** Combine two records of the same show. `primary` wins for facts; `secondary` fills gaps. */
export function combineShows(primary, secondary) {
  const out = { ...secondary, ...primary };
  for (const [k, v] of Object.entries(secondary)) {
    if (isEmpty(out[k]) && !isEmpty(v)) out[k] = v;
  }
  // Media / extras: fill from secondary when primary has none.
  for (const k of ['setlist', 'videos', 'album', 'hero', 'heroImages', 'poster', 'posterUrl', 'legacyGallery', 'pageTitle', 'ticketNote']) {
    if (isEmpty(primary[k]) && !isEmpty(secondary[k])) out[k] = secondary[k];
  }
  if (primary.source === 'legacy' && secondary.source === 'legacy') {
    // Two legacy records of one show: flags found in either record apply.
    for (const k of ['free', 'age21', 'soldOut', 'private']) out[k] = Boolean(primary[k] || secondary[k]);
  }
  const aliases = new Set([...(secondary.aliases || []), ...(primary.aliases || [])]);
  if (secondary.slug) aliases.add(secondary.slug);
  if (primary.slug) aliases.add(primary.slug);
  out.slug = secondary.source === 'legacy' && primary.source !== 'legacy' ? secondary.slug : primary.slug;
  aliases.delete(out.slug);
  out.aliases = [...aliases];
  out.mergedFrom = [...new Set([...(secondary.mergedFrom || [secondary.source]), ...(primary.mergedFrom || [primary.source])])];
  return out;
}

/** Merge records that are the same show (same slug/alias, or same day + fuzzy venue). First one wins facts. */
export function dedupeShows(shows) {
  const out = [];
  for (const show of shows || []) {
    if (!show) continue;
    const keys = new Set([show.slug, ...(show.aliases || [])].filter(Boolean));
    const idx = out.findIndex((s) =>
      [s.slug, ...(s.aliases || [])].some((k) => keys.has(k)) || showMatches(s, show));
    if (idx === -1) out.push(show);
    else out[idx] = combineShows(out[idx], show);
  }
  return out;
}

/**
 * Merge calendar shows with the legacy archive.
 * - Dedupe by slug (incl. legacy aliases), then by same day + fuzzy venue.
 * - Calendar wins for facts; legacy fills setlist/videos/album/hero/poster/legacyGallery.
 * - A legacy show keeps its old slug (URL); the calendar slug becomes an alias.
 */
export function mergeShows(calendarShows = [], legacyShows = []) {
  const calendar = dedupeShows((calendarShows || []).filter((s) => s && s.slug));
  const result = calendar.map((s) => ({ ...s }));
  const alreadyMerged = new Set(); // each calendar show absorbs at most one legacy show
  const legacyLeft = [];
  for (const legacy of legacyShows || []) {
    if (!legacy) continue;
    const keys = new Set([legacy.slug, ...(legacy.aliases || [])].filter(Boolean));
    const candidates = result.map((s, i) => i).filter((i) => !alreadyMerged.has(i));
    const bySlug = candidates.find((i) => [result[i].slug, ...(result[i].aliases || [])].some((k) => keys.has(k)));
    const idx = bySlug ?? candidates.find((i) => showMatches(result[i], legacy));
    if (idx === undefined) {
      legacyLeft.push(legacy);
    } else {
      result[idx] = combineShows(result[idx], legacy);
      alreadyMerged.add(idx);
    }
  }
  return [...result, ...legacyLeft];
}

/**
 * Split shows into upcoming (ascending) and past (descending).
 * A show is upcoming through the end of its calendar day in `timeZone` (default ET).
 * Shows without a parseable date are in neither list.
 */
export function splitShows(shows, now = new Date(), timeZone = DEFAULT_TIMEZONE) {
  const today = dayKeyInZone(now, timeZone);
  const upcoming = [];
  const past = [];
  for (const show of shows || []) {
    const day = showDayKey(show, timeZone);
    if (!day) continue;
    (day >= today ? upcoming : past).push(show);
  }
  const cmp = (a, b) => {
    const da = showDayKey(a, timeZone);
    const db = showDayKey(b, timeZone);
    if (da !== db) return da < db ? -1 : 1;
    if (Boolean(a.allDay) !== Boolean(b.allDay)) return a.allDay ? -1 : 1;
    return showTimestamp(a) - showTimestamp(b) || String(a.slug).localeCompare(String(b.slug));
  };
  upcoming.sort(cmp);
  past.sort((a, b) => cmp(b, a));
  return { upcoming, past };
}

/** Build a lookup that resolves canonical slugs and aliases (case-insensitive fallback). */
export function makeSlugLookup(shows) {
  const map = new Map();
  for (const s of shows || []) {
    for (const k of [s.slug, ...(s.aliases || [])]) {
      if (k && !map.has(k)) map.set(k, s);
    }
  }
  const lower = new Map();
  for (const [k, v] of map) if (!lower.has(k.toLowerCase())) lower.set(k.toLowerCase(), v);
  return (slug) => {
    if (!slug) return null;
    return map.get(slug) || lower.get(String(slug).toLowerCase()) || null;
  };
}

// ---------------------------------------------------------------------------
// Display helpers (timezone-safe). Date-only / all-day shows never shift a day.
function displayParts(show, timeZone) {
  const day = showDayKey(show, timeZone);
  if (!day) return null;
  const dateOnly = show.allDay || DATE_ONLY_RE.test(String(show.date));
  return dateOnly
    ? { instant: new Date(`${day}T12:00:00Z`), tz: 'UTC', dateOnly: true }
    : { instant: new Date(show.date), tz: show.timezone || timeZone, dateOnly: false };
}

/** e.g. "Sat, May 10, 2025". Options: { weekday: 'short'|'long'|false, month: 'short'|'long', year: true|false } */
export function formatShowDate(show, { weekday = 'short', month = 'short', year = true } = {}, timeZone = DEFAULT_TIMEZONE) {
  const p = displayParts(show, timeZone);
  if (!p) return '';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: p.tz,
    ...(weekday ? { weekday } : {}),
    month,
    day: 'numeric',
    ...(year ? { year: 'numeric' } : {}),
  }).format(p.instant);
}

/** e.g. "9:00 PM" in the show's timezone; '' for all-day shows. */
export function formatShowTime(show, timeZone = DEFAULT_TIMEZONE) {
  const p = displayParts(show, timeZone);
  if (!p || p.dateOnly) return '';
  return new Intl.DateTimeFormat('en-US', { timeZone: p.tz, hour: 'numeric', minute: '2-digit' }).format(p.instant);
}

/** "Newark, DE" (or the venue's city only). */
export function formatShowPlace(show) {
  return [show?.city, show?.region].filter(Boolean).join(', ');
}

// ---------------------------------------------------------------------------
// API payload (GET /api/shows → { shows, source, generatedAt })
/** Defensive normalization of one calendar Show from the API (fills defaults; drops invalid). */
export function normalizeCalendarShow(raw) {
  if (!raw || typeof raw !== 'object' || !raw.slug || !raw.date) return null;
  if (!showDayKey(raw)) return null;
  const arr = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x) : []);
  return {
    id: raw.id || `calendar:${raw.slug}`,
    slug: String(raw.slug),
    title: raw.title || raw.venue || '',
    venue: raw.venue || raw.title || '',
    city: raw.city || '',
    region: raw.region || '',
    address: raw.private ? null : (raw.address || null),
    date: raw.date,
    allDay: Boolean(raw.allDay),
    timezone: raw.timezone || DEFAULT_TIMEZONE,
    ticketUrl: raw.ticketUrl || null,
    posterUrl: raw.posterUrl || null,
    album: raw.album || null,
    videos: arr(raw.videos),
    setlist: arr(raw.setlist),
    notes: raw.notes || '',
    free: Boolean(raw.free),
    soldOut: Boolean(raw.soldOut),
    age21: Boolean(raw.age21),
    private: Boolean(raw.private),
    source: raw.source || 'calendar',
    aliases: arr(raw.aliases),
  };
}

export function showsFromApiPayload(payload) {
  if (!payload || !Array.isArray(payload.shows)) return [];
  return payload.shows.map(normalizeCalendarShow).filter(Boolean);
}
