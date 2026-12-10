import { describe, it, expect } from 'vitest';
import {
  splitShows, mergeShows, normalizeLegacyShow, parseLegacyDate, showDayKey, dayKeyInZone,
  venuesMatch, formatShowDate, formatShowTime, normalizeCalendarShow, showsFromApiPayload,
} from '../../src/data/showsModel.js';

const cal = (over) => normalizeCalendarShow({
  id: over.slug, title: 'Venue', venue: 'Venue', city: 'Newark', region: 'DE',
  timezone: 'America/New_York', allDay: false, source: 'calendar', ...over,
});

describe('parseLegacyDate', () => {
  it('parses legacy and ISO day formats', () => {
    expect(parseLegacyDate('May 10, 2025')).toBe('2025-05-10');
    expect(parseLegacyDate('November 29, 2024')).toBe('2024-11-29');
    expect(parseLegacyDate('2026-01-17')).toBe('2026-01-17');
  });
  it('rejects garbage', () => {
    expect(parseLegacyDate('')).toBeNull();
    expect(parseLegacyDate('Smarch 3, 2025')).toBeNull();
    expect(parseLegacyDate('February 30, 2025')).toBeNull();
    expect(parseLegacyDate(undefined)).toBeNull();
  });
});

describe('splitShows', () => {
  // 2026-12-10 15:00 ET
  const now = new Date('2026-12-10T20:00:00Z');

  it('keeps a show that already started today (ET) in upcoming until end of day', () => {
    const earlier = cal({ slug: 'today-early', date: '2026-12-10T14:00:00Z' }); // 9am ET today
    const { upcoming, past } = splitShows([earlier], now);
    expect(upcoming.map((s) => s.slug)).toEqual(['today-early']);
    expect(past).toEqual([]);
  });

  it('moves yesterday to past, sorts upcoming asc and past desc', () => {
    const shows = [
      cal({ slug: 'b', date: '2027-02-01T01:00:00Z' }),
      cal({ slug: 'yesterday', date: '2026-12-09T23:00:00Z' }), // 6pm ET 12/9
      cal({ slug: 'a', date: '2026-12-20T01:00:00Z' }),
      cal({ slug: 'old', date: '2025-05-10T23:00:00Z' }),
    ];
    const { upcoming, past } = splitShows(shows, now);
    expect(upcoming.map((s) => s.slug)).toEqual(['a', 'b']);
    expect(past.map((s) => s.slug)).toEqual(['yesterday', 'old']);
  });

  it('treats all-day / date-only shows as the written calendar day', () => {
    const shows = [
      { slug: 'allday-today', date: '2026-12-10', allDay: true },
      { slug: 'allday-midnight-utc', date: '2026-12-10T00:00:00.000Z', allDay: true },
      { slug: 'allday-yesterday', date: '2026-12-09', allDay: true },
    ];
    // 11:30pm ET on 12/10 (already 12/11 in UTC)
    const lateNow = new Date('2026-12-11T04:30:00Z');
    const { upcoming, past } = splitShows(shows, lateNow);
    expect(upcoming.map((s) => s.slug).sort()).toEqual(['allday-midnight-utc', 'allday-today']);
    expect(past.map((s) => s.slug)).toEqual(['allday-yesterday']);
  });

  it('uses Eastern time, not UTC, near midnight UTC', () => {
    // 10pm ET Dec 10 == 03:00Z Dec 11
    const show = cal({ slug: 'late', date: '2026-12-11T03:00:00Z' });
    expect(showDayKey(show)).toBe('2026-12-10');
    // At 11:59pm ET Dec 10 it is still upcoming
    expect(splitShows([show], new Date('2026-12-11T04:59:00Z')).upcoming).toHaveLength(1);
    // At 12:01am ET Dec 11 it is past
    expect(splitShows([show], new Date('2026-12-11T05:01:00Z')).past).toHaveLength(1);
  });

  it('handles DST (summer, UTC-4)', () => {
    expect(dayKeyInZone(new Date('2026-07-04T03:30:00Z'))).toBe('2026-07-03');
    expect(dayKeyInZone(new Date('2026-07-04T04:30:00Z'))).toBe('2026-07-04');
  });

  it('puts all-day before timed shows on the same day, and skips undated shows', () => {
    const shows = [
      cal({ slug: 'timed', date: '2026-12-12T01:00:00Z' }), // 8pm ET 12/11
      { slug: 'allday', date: '2026-12-11', allDay: true },
      { slug: 'nodate', date: null },
    ];
    const { upcoming, past } = splitShows(shows, now);
    expect(upcoming.map((s) => s.slug)).toEqual(['allday', 'timed']);
    expect(past).toEqual([]);
  });
});

describe('mergeShows', () => {
  const legacy = normalizeLegacyShow({
    title: 'VG At UD Swim House', date: 'May 10, 2025', location: 'Newark, DE',
    poster: '/showposters/swim2.webp', heroImages: ['/SWIMPHOTOS/Image13.webp'],
    photos: ['/SWIMPHOTOS/Image01.webp', '/SWIMPHOTOS/Image02.webp'],
    videos: ['abcdefghijk'], setlist: [{ title: 'Song A' }, { title: 'Song B' }],
  }, { key: 'swim', slug: 'swim' });

  it('dedupes by same day + fuzzy venue: calendar wins facts, legacy fills media; legacy slug kept', () => {
    const c = cal({ slug: '2025-05-10-swim-house', title: 'Swim House', venue: 'Swim House', date: '2025-05-10T19:00:00Z', ticketUrl: 'https://tix.example/1', notes: 'Bring ID' });
    const merged = mergeShows([c], [legacy]);
    expect(merged).toHaveLength(1);
    const s = merged[0];
    expect(s.slug).toBe('swim');
    expect(s.aliases).toContain('2025-05-10-swim-house');
    expect(s.ticketUrl).toBe('https://tix.example/1');
    expect(s.notes).toBe('Bring ID');
    expect(s.title).toBe('Swim House');
    expect(s.setlist).toEqual(['Song A', 'Song B']);
    expect(s.videos).toEqual(['abcdefghijk']);
    expect(s.legacyGallery).toEqual({ folder: 'SWIMPHOTOS', count: 2 });
    expect(s.posterUrl).toBe('/showposters/swim2.webp');
    expect(s.source).toBe('calendar');
  });

  it('dedupes by slug', () => {
    const c = cal({ slug: 'swim', title: 'Totally Different Name', date: '2025-05-10T19:00:00Z', setlist: ['Calendar Song'] });
    const merged = mergeShows([c], [legacy]);
    expect(merged).toHaveLength(1);
    expect(merged[0].setlist).toEqual(['Calendar Song']); // calendar data present → wins
  });

  it('does not merge different venues on the same day', () => {
    const c = cal({ slug: '2025-05-10-union-firehouse', title: 'Union Firehouse', venue: 'Union Firehouse', date: '2025-05-10T23:00:00Z' });
    expect(mergeShows([c], [legacy])).toHaveLength(2);
  });

  it('dedupes duplicate calendar events and passes through when calendar is empty', () => {
    const a = cal({ slug: 'x', date: '2027-01-01T01:00:00Z' });
    expect(mergeShows([a, { ...a }], [])).toHaveLength(1);
    expect(mergeShows([], [legacy])).toEqual([legacy]);
    expect(mergeShows(undefined, undefined)).toEqual([]);
  });
});

describe('venuesMatch', () => {
  it('matches abbreviations and prefixes', () => {
    expect(venuesMatch('Deer Park BOTB', 'Deer Park Battle of the Bands')).toBe(true);
    expect(venuesMatch('Swim House', 'VG At UD Swim House')).toBe(true);
    expect(venuesMatch('Conch Island', 'Deer Park Tavern')).toBe(false);
    expect(venuesMatch('', 'Deer Park')).toBe(false);
  });
});

describe('formatting', () => {
  it('never shifts date-only shows a day back', () => {
    expect(formatShowDate({ date: '2025-05-10', allDay: true })).toBe('Sat, May 10, 2025');
    expect(formatShowTime({ date: '2025-05-10', allDay: true })).toBe('');
  });
  it('formats timed shows in Eastern time', () => {
    const s = { date: '2026-12-11T02:00:00Z', allDay: false, timezone: 'America/New_York' };
    expect(formatShowDate(s, { weekday: false })).toBe('Dec 10, 2026');
    expect(formatShowTime(s)).toBe('9:00 PM');
  });
});

describe('API payload normalization', () => {
  it('drops invalid shows, fills defaults, hides private addresses', () => {
    const shows = showsFromApiPayload({
      source: 'calendar',
      shows: [
        { slug: 'ok', date: '2027-01-01T01:00:00Z', title: 'A', address: '1 Main St', private: true },
        { slug: 'nodate', title: 'B' },
        null,
        { date: '2027-01-01', title: 'no slug' },
      ],
    });
    expect(shows).toHaveLength(1);
    expect(shows[0].address).toBeNull();
    expect(shows[0].videos).toEqual([]);
    expect(showsFromApiPayload(null)).toEqual([]);
    expect(showsFromApiPayload({ shows: 'nope' })).toEqual([]);
  });
});
