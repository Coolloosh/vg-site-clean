import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  dedupeReleases,
  normalizeAlbum,
  normalizeReleaseDate,
  releaseType,
  slugify,
  titleKey,
} from '../../api/_lib/spotify.js';
import { createReq, createRes, jsonResponse } from './_helpers.js';

function album(overrides = {}) {
  return {
    id: 'alb1',
    name: 'Flies of Desire',
    album_type: 'album',
    total_tracks: 10,
    release_date: '2025-05-02',
    release_date_precision: 'day',
    images: [{ url: 'https://i.scdn.co/image/a', width: 640, height: 640 }],
    external_urls: { spotify: 'https://open.spotify.com/album/alb1' },
    ...overrides,
  };
}

describe('spotify normalization', () => {
  it('maps an album to the Release contract', () => {
    expect(normalizeAlbum(album())).toEqual({
      id: 'alb1',
      slug: 'flies-of-desire',
      title: 'Flies of Desire',
      type: 'album',
      releaseDate: '2025-05-02',
      artwork: [{ url: 'https://i.scdn.co/image/a', width: 640, height: 640 }],
      spotifyUrl: 'https://open.spotify.com/album/alb1',
      totalTracks: 10,
      source: 'spotify',
    });
  });

  it('includes tracks when the full album object is available', () => {
    const r = normalizeAlbum(album({
      tracks: { items: [{ name: 'Intro', duration_ms: 61000, external_urls: { spotify: 'https://open.spotify.com/track/t1' } }] },
    }));
    expect(r.tracks).toEqual([{ title: 'Intro', durationMs: 61000, spotifyUrl: 'https://open.spotify.com/track/t1' }]);
  });

  it('pads year/month precision dates', () => {
    expect(normalizeReleaseDate('2024', 'year')).toBe('2024-01-01');
    expect(normalizeReleaseDate('2024-03', 'month')).toBe('2024-03-01');
    expect(normalizeReleaseDate('2024-03-09', 'day')).toBe('2024-03-09');
  });

  it('classifies singles, EPs and compilations', () => {
    expect(releaseType({ album_type: 'single', total_tracks: 1, name: 'Song' })).toBe('single');
    expect(releaseType({ album_type: 'single', total_tracks: 5, name: 'Five' })).toBe('ep');
    expect(releaseType({ album_type: 'single', total_tracks: 2, name: 'Two - EP' })).toBe('ep');
    expect(releaseType({ album_type: 'compilation', total_tracks: 12 })).toBe('compilation');
  });

  it('slugifies titles predictably', () => {
    expect(slugify('Letty’s Song (Live @ Oddity Bar)')).toBe('letty-s-song-live-oddity-bar');
    expect(slugify('Café & Crème')).toBe('cafe-and-creme');
    expect(titleKey('Shine - Single')).toBe(titleKey('shine'));
    expect(titleKey('Shine (Explicit)')).toBe('shine');
  });
});

describe('dedupeReleases', () => {
  it('keeps the earliest copy of the same release', () => {
    const out = dedupeReleases([
      normalizeAlbum(album({ id: 'late', release_date: '2025-06-01' })),
      normalizeAlbum(album({ id: 'early', release_date: '2025-05-02' })),
    ]);
    expect(out.map((r) => r.id)).toEqual(['early']);
  });

  it('on the same date keeps the copy with the most tracks', () => {
    const out = dedupeReleases([
      normalizeAlbum(album({ id: 'clean', name: 'Flies of Desire (Clean)', total_tracks: 9 })),
      normalizeAlbum(album({ id: 'full', total_tracks: 10 })),
    ]);
    expect(out.map((r) => r.id)).toEqual(['full']);
  });

  it('keeps a same-titled single and album as separate releases with unique slugs', () => {
    const out = dedupeReleases([
      normalizeAlbum(album({ id: 's', album_type: 'single', total_tracks: 1, release_date: '2025-03-01' })),
      normalizeAlbum(album({ id: 'a' })),
    ]);
    expect(out.map((r) => [r.id, r.slug])).toEqual([
      ['a', 'flies-of-desire'],
      ['s', 'flies-of-desire-single'],
    ]);
  });

  it('sorts newest first', () => {
    const out = dedupeReleases([
      normalizeAlbum(album({ id: 'old', name: 'Old', release_date: '2023-01-01' })),
      normalizeAlbum(album({ id: 'new', name: 'New', release_date: '2026-01-01' })),
    ]);
    expect(out.map((r) => r.id)).toEqual(['new', 'old']);
  });
});

describe('GET /api/releases', () => {
  beforeEach(() => {
    vi.resetModules(); // reset the module-scope token cache
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('SPOTIFY_CLIENT_ID', 'cid');
    vi.stubEnv('SPOTIFY_CLIENT_SECRET', 'secret');
    vi.stubEnv('SPOTIFY_ARTIST_ID', '');
  });

  async function call() {
    const { default: handler } = await import('../../api/releases.js');
    const res = createRes();
    await handler(createReq({ method: 'GET' }), res);
    return res;
  }

  it('fetches token, pages artist albums, de-dupes and adds tracks', async () => {
    const urls = [];
    vi.stubGlobal('fetch', vi.fn(async (url, init = {}) => {
      urls.push(String(url));
      const u = new URL(url);
      if (u.host === 'accounts.spotify.com') {
        expect(init.headers.Authorization).toBe(`Basic ${Buffer.from('cid:secret').toString('base64')}`);
        return jsonResponse({ access_token: 'tok', expires_in: 3600 });
      }
      if (u.pathname.endsWith('/albums') && u.pathname.includes('/artists/12x1KFm8qY060D9wyrjyqo')) {
        expect(u.searchParams.get('limit')).toBe('10');
        if (!u.searchParams.get('offset')) {
          return jsonResponse({ items: [album()], next: `${u.origin}${u.pathname}?offset=10&limit=10` });
        }
        return jsonResponse({ items: [album({ id: 'dup', release_date: '2025-07-01' })], next: null });
      }
      if (u.pathname === '/v1/albums/alb1') {
        return jsonResponse({ ...album(), tracks: { items: [{ name: 'Intro', duration_ms: 1000, external_urls: { spotify: 'x' } }] } });
      }
      throw new Error(`unexpected ${url}`);
    }));
    const res = await call();
    expect(res.statusCode).toBe(200);
    expect(res.body.source).toBe('spotify');
    expect(res.body.releases).toHaveLength(1);
    expect(res.body.releases[0]).toMatchObject({ id: 'alb1', slug: 'flies-of-desire', tracks: [{ title: 'Intro' }] });
    expect(res.headers['cache-control']).toBe('s-maxage=3600, stale-while-revalidate=86400');
    expect(urls.some((u) => u.includes('/v1/albums?ids='))).toBe(false);
  });

  it('keeps releases without tracks when album details fail', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      const u = new URL(url);
      if (u.host === 'accounts.spotify.com') return jsonResponse({ access_token: 'tok', expires_in: 3600 });
      if (u.pathname.startsWith('/v1/artists/')) return jsonResponse({ items: [album()], next: null });
      return jsonResponse({ error: { status: 403 } }, 403);
    }));
    const res = await call();
    expect(res.body.source).toBe('spotify');
    expect(res.body.releases[0].tracks).toBeUndefined();
  });

  it('falls back to static without credentials', async () => {
    vi.stubEnv('SPOTIFY_CLIENT_SECRET', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const res = await call();
    expect(res.body).toMatchObject({ releases: [], source: 'static' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('falls back to static on upstream errors', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: 'invalid_client' }, 400)));
    const res = await call();
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ releases: [], source: 'static' });
  });
});
