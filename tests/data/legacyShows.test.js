import { describe, it, expect } from 'vitest';
import { legacyShows, getStaticShows } from '../../src/data/legacyShows.js';
import { showData } from '../../src/videoData.js';
import { upcomingShows } from '../../src/Showsdata.js';

// Every /shows/<slug> route that exists in App.jsx today.
const ROUTE_SLUGS = [
  'deer-park-11-29', 'dp-3-7', 'dp-5-2', 'UDANCEBOTB', 'conch-4-26', 'smyrna', 'conch-6-20',
  'punkflea', 'cats', 'trapt', 'dpbotb', 'botb3', 'udress', 'union', 'swim', 'rooney-7-12',
  'splitz', 'conch-8-8', 'station-7-16', 'rons-8-23', 'bayard-7-25',
];

describe('legacy archive', () => {
  it('has no duplicate slugs or aliases', () => {
    const keys = legacyShows.flatMap((s) => [s.slug, ...(s.aliases || [])]);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('has no two shows sharing a gallery folder', () => {
    const folders = legacyShows.map((s) => s.legacyGallery?.folder).filter(Boolean);
    expect(new Set(folders).size).toBe(folders.length);
  });

  it('has no duplicate video lists between shows', () => {
    const lists = legacyShows.filter((s) => s.videos.length > 5).map((s) => s.videos.join(','));
    // deer-park-11-29 and dp-3-7 share 36 IDs (OWNER-VERIFY) but are not identical lists.
    expect(new Set(lists).size).toBe(lists.length);
  });

  it('resolves every existing show URL and every old upcoming-list slug', () => {
    const { bySlug } = getStaticShows();
    for (const slug of ROUTE_SLUGS) expect(bySlug(slug), slug).toBeTruthy();
    for (const s of upcomingShows) expect(bySlug(s.slug), s.slug).toBeTruthy();
    for (const key of Object.keys(showData)) expect(bySlug(key), key).toBeTruthy();
  });

  it('normalizes to the §1 Show shape with source "legacy"', () => {
    for (const s of legacyShows) {
      expect(s.source).toBe('legacy');
      expect(Array.isArray(s.videos)).toBe(true);
      expect(s.setlist.every((x) => typeof x === 'string')).toBe(true);
      for (const k of ['id', 'slug', 'title', 'venue', 'city', 'region', 'address', 'date', 'allDay', 'timezone',
        'ticketUrl', 'posterUrl', 'album', 'notes', 'free', 'soldOut', 'age21', 'private']) {
        expect(s, `${s.slug}.${k}`).toHaveProperty(k);
      }
    }
  });

  it('no longer shows Deer Park 11/29 media on the six July/Aug 2025 shows', () => {
    const { bySlug } = getStaticShows();
    for (const slug of ['rooney-7-12', 'station-7-16', 'bayard-7-25', 'conch-8-8', 'splitz', 'rons-8-23']) {
      const s = bySlug(slug);
      expect(s.legacyGallery).toBeNull();
      expect(s.videos).toEqual([]);
      expect(s.posterUrl).toBeNull();
    }
    expect(bySlug('deer-park-11-29').legacyGallery).toEqual({ folder: 'DP1129PHOTOS', count: 878 });
  });

  it('Letty\'s is its own show and Swim House keeps its old upcoming URL', () => {
    const { bySlug } = getStaticShows();
    expect(bySlug('lettys-6-27').venue).toBe("Letty's");
    expect(bySlug('Swim-House-5-10').slug).toBe('swim');
  });

  it('puts every 2025 show in the past as of 2026-12-10', () => {
    const { upcoming, past } = getStaticShows(new Date('2026-12-10T17:00:00Z'));
    expect(upcoming).toEqual([]);
    expect(past[0].slug).toBe('rons-8-23');
    expect(past.at(-1).slug).toBe('deer-park-11-29');
  });
});
