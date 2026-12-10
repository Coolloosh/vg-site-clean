// Pure Google Calendar → Show normalization for api/shows.js.
// Conventions: audit/09-implementation-plan.md §0 "Calendar event convention".

const DEFAULT_TIMEZONE = 'America/New_York';
const URL_RE = /https?:\/\/[^\s<>"')]+/gi;
const KEY_LINE_RE = /^\s*(tickets?|poster|album|videos?|setlist|slug)\s*:\s*(.*)$/i;
const COUNTRY_RE = /^(usa|us|u\.s\.a?\.?|united states( of america)?)$/i;
const REGION_RE = /^([A-Z]{2})(?:\s+(\d{5}(?:-\d{4})?))?$/;

export function slugify(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

function decodeEntities(value) {
  return value
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#039;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/** Google descriptions may be HTML (<br>, <a href>, <b>…) or plain text. */
export function stripHtml(value = '') {
  return decodeEntities(
    String(value)
      // Keep the real target of links whose text was shortened.
      .replace(/<a\s[^>]*href\s*=\s*"([^"]+)"[^>]*>(.*?)<\/a>/gi, (_, href, text) => {
        const plain = text.replace(/<[^>]*>/g, '').trim();
        return /^https?:\/\//i.test(plain) ? plain : href;
      })
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h\d)>/gi, '\n')
      .replace(/<[^>]*>/g, ''),
  )
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
}

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

/** Accepts a bare 11-char ID or any common YouTube URL form. */
export function extractYouTubeId(token) {
  const value = String(token || '').trim();
  if (!value) return null;
  if (YT_ID.test(value)) return value;
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '');
  let candidate = null;
  if (host === 'youtu.be') {
    candidate = url.pathname.split('/')[1];
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    candidate = url.searchParams.get('v');
    if (!candidate) {
      const match = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/);
      candidate = match?.[1] || null;
    }
  }
  return candidate && YT_ID.test(candidate) ? candidate : null;
}

function parseVideos(value) {
  const ids = String(value || '')
    .split(/[\s,|]+/)
    .map(extractYouTubeId)
    .filter(Boolean);
  return [...new Set(ids)];
}

function splitSetlist(value) {
  return String(value || '')
    .split(/\||\n/)
    .map((song) => song.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim())
    .filter(Boolean);
}

function firstUrl(text) {
  return String(text || '').match(URL_RE)?.[0] || null;
}

/**
 * Parse `Key: value` lines + keywords from a (plain-text) description.
 * A `Setlist:` line with no value takes the following lines until a blank
 * line or the next key.
 */
export function parseDescription(rawDescription = '') {
  const text = stripHtml(rawDescription);
  const lines = text.split('\n');
  const fields = { tickets: null, poster: null, album: null, videos: [], setlist: [], slug: null };
  const noteLines = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const match = line.match(KEY_LINE_RE);
    if (!match) {
      noteLines.push(line);
      continue;
    }
    const key = match[1].toLowerCase();
    const value = match[2].trim();
    if (key.startsWith('ticket')) {
      fields.tickets = firstUrl(value) || fields.tickets;
    } else if (key === 'poster') {
      fields.poster = value || fields.poster;
    } else if (key === 'album') {
      fields.album = value ? value.replace(/\s+/g, '-') : fields.album;
    } else if (key.startsWith('video')) {
      fields.videos.push(...parseVideos(value));
    } else if (key === 'slug') {
      fields.slug = slugify(value) || fields.slug;
    } else if (key === 'setlist') {
      let setlistText = value;
      if (!value) {
        const collected = [];
        while (i + 1 < lines.length && lines[i + 1].trim() && !KEY_LINE_RE.test(lines[i + 1])) {
          i += 1;
          collected.push(lines[i]);
        }
        setlistText = collected.join('\n');
      }
      fields.setlist.push(...splitSetlist(setlistText));
    }
  }
  fields.videos = [...new Set(fields.videos)];

  // Fallback ticket link: the first non-YouTube URL in the free text.
  if (!fields.tickets) {
    const urls = noteLines.join('\n').match(URL_RE) || [];
    fields.tickets = urls.find((u) => !extractYouTubeId(u)) || null;
  }

  const notes = noteLines
    .map((l) => l.trim())
    .filter((l) => l && !/^(free|21\+|sold\s*out|private)[.!]?$/i.test(l))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .slice(0, 1000);

  return { ...fields, notes, text };
}

/** Keyword flags from title + description (URLs removed so they can't trigger). */
export function parseKeywords(...parts) {
  const haystack = parts.join(' ').replace(URL_RE, ' ');
  return {
    free: /\bfree\b/i.test(haystack),
    age21: /(^|[^\d])21\s*\+/.test(haystack),
    soldOut: /\bsold[\s-]*out\b/i.test(haystack),
    private: /\bprivate\b/i.test(haystack),
  };
}

/**
 * Best-effort split of a Google location string, e.g.
 * "Deer Park Tavern, 108 W Main St, Newark, DE 19711, USA".
 */
export function parseLocation(location = '') {
  const raw = String(location || '').replace(/\s+/g, ' ').trim();
  const empty = { venue: '', city: '', region: '', address: null };
  if (!raw) return empty;

  const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1 && COUNTRY_RE.test(parts[parts.length - 1])) parts.pop();

  let regionIdx = -1;
  for (let i = parts.length - 1; i >= 1; i -= 1) {
    if (REGION_RE.test(parts[i])) {
      regionIdx = i;
      break;
    }
  }

  const looksLikeStreet = (p) => /^\d/.test(p);
  let venue = '';
  let city = '';
  let region = '';
  if (regionIdx >= 1) {
    region = parts[regionIdx].match(REGION_RE)[1];
    city = parts[regionIdx - 1];
    const before = parts.slice(0, regionIdx - 1);
    if (before.length && !looksLikeStreet(before[0])) venue = before[0];
  } else if (parts.length === 1) {
    venue = looksLikeStreet(parts[0]) ? '' : parts[0];
  } else if (!looksLikeStreet(parts[0])) {
    venue = parts[0];
  }

  // Full address = everything except the venue name (and the country).
  const addressParts = venue ? parts.slice(1) : parts;
  const address = addressParts.length && (regionIdx >= 1 || addressParts.some(looksLikeStreet))
    ? addressParts.join(', ')
    : null;

  return { venue, city, region, address };
}

function eventDate(start = {}) {
  if (start.dateTime) {
    return { date: start.dateTime, day: start.dateTime.slice(0, 10), allDay: false };
  }
  if (start.date) {
    // No offset on purpose: clients parse it as local midnight.
    return { date: `${start.date}T00:00:00`, day: start.date, allDay: true };
  }
  return null;
}

/** Title tag filter (e.g. "[VG]"): returns the stripped title, or null if the event should be skipped. */
export function applyTitleTag(summary, titleTag) {
  const title = String(summary || '').trim();
  const tag = String(titleTag || '').trim();
  if (!tag) return title;
  const lower = title.toLowerCase();
  const index = lower.indexOf(tag.toLowerCase());
  if (index === -1) return null;
  return `${title.slice(0, index)} ${title.slice(index + tag.length)}`
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—:|]+|[\s\-–—:|]+$/g, '')
    .trim();
}

/** Google event → Show (contract in audit/09 §1). Returns null to skip. */
export function normalizeEvent(event, { titleTag = '', calendarTimeZone = '' } = {}) {
  if (!event || event.status === 'cancelled') return null;
  const title = applyTitleTag(event.summary, titleTag);
  if (title === null) return null;
  const when = eventDate(event.start);
  if (!when) return null;

  const details = parseDescription(event.description || '');
  const flags = parseKeywords(title, details.text);
  const loc = parseLocation(event.location || '');
  const displayTitle = title || loc.venue || 'Vanylla Godzylla';

  const slug = details.slug || `${when.day}-${slugify(displayTitle) || 'show'}`;

  return {
    id: event.id,
    slug,
    title: displayTitle,
    venue: loc.venue || displayTitle,
    city: loc.city,
    region: loc.region,
    address: flags.private ? null : loc.address,
    date: when.date,
    allDay: when.allDay,
    timezone: event.start?.timeZone || calendarTimeZone || DEFAULT_TIMEZONE,
    ticketUrl: details.tickets,
    posterUrl: details.poster,
    album: details.album,
    videos: details.videos,
    setlist: details.setlist,
    notes: details.notes,
    free: flags.free,
    soldOut: flags.soldOut,
    age21: flags.age21,
    private: flags.private,
    source: 'calendar',
  };
}

/** Normalize a list of events; de-duplicates slugs (second same-day same-title gets "-2"). */
export function normalizeEvents(items = [], options = {}) {
  const seen = new Map();
  const shows = [];
  for (const event of items) {
    const show = normalizeEvent(event, options);
    if (!show) continue;
    const count = seen.get(show.slug) || 0;
    seen.set(show.slug, count + 1);
    if (count > 0) show.slug = `${show.slug}-${count + 1}`;
    shows.push(show);
  }
  return shows; // Google already returns them ordered by start time
}
