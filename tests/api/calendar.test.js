import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyTitleTag,
  extractYouTubeId,
  normalizeEvent,
  normalizeEvents,
  parseDescription,
  parseLocation,
  stripHtml,
} from '../../api/_lib/calendar.js';
import { createReq, createRes, jsonResponse } from './_helpers.js';

const baseEvent = {
  id: 'evt123',
  status: 'confirmed',
  summary: 'Deer Park Tavern',
  location: 'Deer Park Tavern, 108 W Main St, Newark, DE 19711, USA',
  start: { dateTime: '2026-01-17T21:00:00-05:00', timeZone: 'America/New_York' },
  description: '',
};

describe('calendar description parsing', () => {
  it('parses Key: value lines case-insensitively', () => {
    const d = parseDescription([
      'tickets: https://tix.example.com/vg?id=1',
      'Poster: https://img.example.com/poster.jpg',
      'ALBUM: 2026-01-17-deer-park-tavern',
      'Videos: dQw4w9WgXcQ, https://youtu.be/abcdefghijk https://www.youtube.com/watch?v=ZYXWVUTSRQP&t=3',
      'Setlist: Song A | Song B |  Song C ',
      'Slug: My Custom Slug',
      'Doors at 8. Bring earplugs.',
    ].join('\n'));
    expect(d.tickets).toBe('https://tix.example.com/vg?id=1');
    expect(d.poster).toBe('https://img.example.com/poster.jpg');
    expect(d.album).toBe('2026-01-17-deer-park-tavern');
    expect(d.videos).toEqual(['dQw4w9WgXcQ', 'abcdefghijk', 'ZYXWVUTSRQP']);
    expect(d.setlist).toEqual(['Song A', 'Song B', 'Song C']);
    expect(d.slug).toBe('my-custom-slug');
    expect(d.notes).toBe('Doors at 8. Bring earplugs.');
  });

  it('accepts a multi-line setlist after an empty Setlist: line', () => {
    const d = parseDescription('Setlist:\n1. Intro\n2) Flies of Desire\n- Encore\n\nSee you there');
    expect(d.setlist).toEqual(['Intro', 'Flies of Desire', 'Encore']);
    expect(d.notes).toBe('See you there');
  });

  it('handles HTML descriptions from the Google Calendar editor', () => {
    const html = 'Tickets: <a href="https://tix.example.com/long-url">tix.example.com</a><br>Setlist: A | B<br><b>Free</b> show!';
    expect(stripHtml(html)).toContain('Tickets: https://tix.example.com/long-url');
    const d = parseDescription(html);
    expect(d.tickets).toBe('https://tix.example.com/long-url');
    expect(d.setlist).toEqual(['A', 'B']);
  });

  it('falls back to the first non-YouTube URL for tickets', () => {
    const d = parseDescription('Watch https://youtu.be/abcdefghijk\nInfo https://www.facebook.com/events/1');
    expect(d.tickets).toBe('https://www.facebook.com/events/1');
  });

  it('extracts YouTube IDs from every common URL form', () => {
    expect(extractYouTubeId('https://www.youtube.com/embed/abcdefghijk')).toBe('abcdefghijk');
    expect(extractYouTubeId('https://youtube.com/shorts/abcdefghijk?si=x')).toBe('abcdefghijk');
    expect(extractYouTubeId('https://m.youtube.com/watch?v=abcdefghijk')).toBe('abcdefghijk');
    expect(extractYouTubeId('https://www.youtube.com/live/abcdefghijk')).toBe('abcdefghijk');
    expect(extractYouTubeId('youtu.be/abcdefghijk')).toBe('abcdefghijk');
    expect(extractYouTubeId('https://vimeo.com/123')).toBeNull();
    expect(extractYouTubeId('short')).toBeNull();
  });
});

describe('event normalization', () => {
  it('builds the Show contract with venue/city/region parsed from location', () => {
    const show = normalizeEvent({ ...baseEvent, description: 'Tickets: https://t.example.com\n21+ show' });
    expect(show).toMatchObject({
      id: 'evt123',
      slug: '2026-01-17-deer-park-tavern',
      title: 'Deer Park Tavern',
      venue: 'Deer Park Tavern',
      city: 'Newark',
      region: 'DE',
      address: '108 W Main St, Newark, DE 19711',
      date: '2026-01-17T21:00:00-05:00',
      allDay: false,
      timezone: 'America/New_York',
      ticketUrl: 'https://t.example.com',
      videos: [],
      setlist: [],
      age21: true,
      free: false,
      soldOut: false,
      private: false,
      source: 'calendar',
    });
  });

  it('keeps the slug stable when the description changes', () => {
    const a = normalizeEvent(baseEvent);
    const b = normalizeEvent({ ...baseEvent, description: 'Setlist: X | Y\nSold out!', location: 'Somewhere else' });
    expect(b.slug).toBe(a.slug);
    expect(b.soldOut).toBe(true);
  });

  it('uses the Slug: override when present', () => {
    expect(normalizeEvent({ ...baseEvent, description: 'Slug: dpt-release-party' }).slug).toBe('dpt-release-party');
  });

  it('de-duplicates same-day same-title slugs', () => {
    const shows = normalizeEvents([baseEvent, { ...baseEvent, id: 'evt456' }]);
    expect(shows.map((s) => s.slug)).toEqual(['2026-01-17-deer-park-tavern', '2026-01-17-deer-park-tavern-2']);
  });

  it('handles all-day events as local dates', () => {
    const show = normalizeEvent({ ...baseEvent, start: { date: '2026-07-04' } }, { calendarTimeZone: 'America/Chicago' });
    expect(show.date).toBe('2026-07-04T00:00:00');
    expect(show.allDay).toBe(true);
    expect(show.slug).toBe('2026-07-04-deer-park-tavern');
    expect(show.timezone).toBe('America/Chicago');
  });

  it('hides the address of private events but keeps city/region', () => {
    const show = normalizeEvent({
      ...baseEvent,
      summary: 'Backyard Party',
      location: '12 Oak Lane, Hockessin, DE 19707, USA',
      description: 'Private event',
    });
    expect(show.private).toBe(true);
    expect(show.address).toBeNull();
    expect(show.city).toBe('Hockessin');
    expect(show.region).toBe('DE');
    expect(show.venue).toBe('Backyard Party');
  });

  it('does not treat words inside URLs as keywords', () => {
    const show = normalizeEvent({ ...baseEvent, description: 'Tickets: https://example.com/free-private-sold-out' });
    expect(show.free).toBe(false);
    expect(show.private).toBe(false);
    expect(show.soldOut).toBe(false);
  });

  it('skips cancelled events and events without a start', () => {
    expect(normalizeEvent({ ...baseEvent, status: 'cancelled' })).toBeNull();
    expect(normalizeEvent({ ...baseEvent, start: {} })).toBeNull();
  });

  it('filters by title tag and strips it', () => {
    expect(applyTitleTag('[VG] Deer Park Tavern', '[VG]')).toBe('Deer Park Tavern');
    expect(applyTitleTag('Deer Park Tavern [vg]', '[VG]')).toBe('Deer Park Tavern');
    expect(applyTitleTag('Covers night', '[VG]')).toBeNull();
    const shows = normalizeEvents(
      [{ ...baseEvent, summary: '[VG] Deer Park Tavern' }, { ...baseEvent, id: 'c', summary: 'Covers gig' }],
      { titleTag: '[VG]' },
    );
    expect(shows).toHaveLength(1);
    expect(shows[0].title).toBe('Deer Park Tavern');
    expect(shows[0].slug).toBe('2026-01-17-deer-park-tavern');
  });
});

describe('location parsing', () => {
  it.each([
    ['Deer Park Tavern', { venue: 'Deer Park Tavern', city: '', region: '', address: null }],
    ['Newark, DE', { venue: '', city: 'Newark', region: 'DE', address: 'Newark, DE' }],
    ['108 W Main St, Newark, DE 19711, United States', { venue: '', city: 'Newark', region: 'DE', address: '108 W Main St, Newark, DE 19711' }],
    ['The Queen, 500 N Market St, Wilmington, DE 19801', { venue: 'The Queen', city: 'Wilmington', region: 'DE', address: '500 N Market St, Wilmington, DE 19801' }],
    ['', { venue: '', city: '', region: '', address: null }],
  ])('%s', (input, expected) => {
    expect(parseLocation(input)).toEqual(expected);
  });
});

describe('GET /api/shows', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('GOOGLE_CALENDAR_ID', 'cal@group.calendar.google.com');
    vi.stubEnv('GOOGLE_API_KEY', 'AIza-dummy');
    vi.stubEnv('SHOWS_TITLE_TAG', '');
  });

  async function call() {
    const { default: handler } = await import('../../api/shows.js');
    const res = createRes();
    await handler(createReq({ method: 'GET' }), res);
    return res;
  }

  it('paginates and returns calendar shows with cache headers', async () => {
    const fetchMock = vi.fn(async (url) => {
      const u = new URL(url);
      expect(u.searchParams.get('singleEvents')).toBe('true');
      if (!u.searchParams.get('pageToken')) {
        return jsonResponse({ timeZone: 'America/New_York', items: [baseEvent], nextPageToken: 'p2' });
      }
      return jsonResponse({ items: [{ ...baseEvent, id: 'e2', summary: 'Oddity Bar', start: { date: '2026-02-01' } }] });
    });
    vi.stubGlobal('fetch', fetchMock);
    const res = await call();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.statusCode).toBe(200);
    expect(res.body.source).toBe('calendar');
    expect(res.body.shows.map((s) => s.slug)).toEqual(['2026-01-17-deer-park-tavern', '2026-02-01-oddity-bar']);
    expect(res.headers['cache-control']).toBe('s-maxage=300, stale-while-revalidate=86400');
  });

  it('falls back to static on missing env', async () => {
    vi.stubEnv('GOOGLE_API_KEY', '');
    vi.stubEnv('GOOGLE_CALENDAR_API_KEY', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const res = await call();
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ shows: [], source: 'static' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('accepts GOOGLE_CALENDAR_API_KEY for parity with the covers site', async () => {
    vi.stubEnv('GOOGLE_API_KEY', '');
    vi.stubEnv('GOOGLE_CALENDAR_API_KEY', 'AIza-covers');
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      expect(new URL(url).searchParams.get('key')).toBe('AIza-covers');
      return jsonResponse({ items: [] });
    }));
    const res = await call();
    expect(res.body.source).toBe('calendar');
  });

  it('falls back to static on upstream error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: { message: 'API key not valid' } }, 400)));
    const res = await call();
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ shows: [], source: 'static' });
    expect(console.error).toHaveBeenCalled();
  });
});
