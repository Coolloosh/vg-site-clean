import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildRoutes, resolveImage, isSafeSegment } from '../../scripts/seo/routes.mjs';
import { buildSitemap } from '../../scripts/seo/sitemap.mjs';
import { applyHeadTags } from '../../scripts/seo/html.mjs';
import { fileForRoute, headForRoute } from '../../scripts/prerender-heads.mjs';
import { formatShowDate, showDayKey, splitShows } from '../../src/data/showsModel.js';
import { getStaticShows, legacyShows } from '../../src/data/legacyShows.js';
import { getStaticReleases } from '../../src/data/releasesModel.js';
import { merchItems, SHIPPING_FLAT_CENTS } from '../../src/merchData.js';
import { coverReleases } from '../../src/musicData.js';
import { SITE_URL, SITE_NAME, SOCIAL_LINKS } from '../../src/config/social.js';
import siteImages from '../../src/media/siteImages.json';

const SITE = 'https://www.vanyllagodzylla.com';
const helpers = { formatShowDate, showDayKey };
const NOW = new Date('2026-12-10T12:00:00Z');

const IMAGES = {
  '/poster.png': { w: 2000, h: 3000, webp: { 640: '/img/poster-640.webp', 1280: '/img/poster-1280.webp', 1920: '/img/poster-1920.webp' } },
  '/cover.png': { w: 1000, h: 1000, webp: { 320: '/img/cover-320.webp', 960: '/img/cover-960.webp' } },
};

function fixtureInput(overrides = {}) {
  const album = {
    slug: 'big-album', title: 'Big "Album" & Co', type: 'album', releaseDate: '2024-12-12', cover: '/cover.png',
    spotifyUrl: 'https://open.spotify.com/album/abc?si=1', tracks: [],
  };
  const track = {
    slug: 'song-one', title: 'Song </script> One', releaseSlug: 'big-album', releaseTitle: album.title, releaseType: 'album',
    releaseDate: '2024-12-12', cover: '/cover.png', spotifyUrl: 'https://open.spotify.com/track/xyz?si=2', lyrics: 'la', youtubeId: null, trackNumber: 1,
  };
  album.tracks = [track];
  const show = {
    slug: 'bobs-1-2', aliases: ['Bobs-Old', 'has space'], title: `Bob's "Bar" & Grill`, venue: `Bob's "Bar" & Grill`,
    city: 'Newark', region: 'DE', address: '123 Main St, Newark, DE 19711', date: '2027-01-02', allDay: true, timezone: 'America/New_York',
    ticketUrl: 'https://tickets.example.com/e?id=1&x=2', posterUrl: '/poster.png', videos: [], setlist: [], free: false, soldOut: false, age21: true, private: false,
  };
  const past = { ...show, slug: 'old-show', aliases: [], date: '2025-05-02', ticketUrl: null, posterUrl: null, hero: null, videos: ['dQw4w9WgXcQ'], legacyGallery: { folder: 'X', count: 3 } };
  const all = [show, past];
  return {
    siteUrl: SITE, siteName: 'Vanylla Godzylla', socialUrls: ['https://www.instagram.com/x/'], now: NOW, siteImages: IMAGES,
    shows: { all, ...splitShows(all, NOW) },
    releases: { releases: [album], tracks: [track] },
    merchItems: [{ id: 'Tee', name: 'Tee & "Co"', price: 2500, image: '/cover.png', description: 'A tee.', sizes: ['S', 'XL'] }],
    shippingCents: 500,
    covers: [{ id: 'allstar', title: 'All Star', originalArtist: 'Smash Mouth', youtubeId: '0bbTDkS3O-0' }, { id: 'bad id', title: 'X' }, { id: 'novideo', title: 'Y' }],
    galleries: { photos: [{ key: 'old-show', show: past }], videos: [{ key: 'old-show', show: past }] },
    helpers,
    ...overrides,
  };
}

const byPath = (routes) => new Map(routes.map((r) => [r.path, r]));

describe('buildRoutes (fixtures)', () => {
  const routes = buildRoutes(fixtureInput());
  const map = byPath(routes);

  it('covers the static pages', () => {
    for (const p of ['/', '/band', '/music', '/shows', '/past-shows', '/merch', '/gallery/photos', '/gallery/videos', '/fanclub', '/contact', '/booking', '/privacy', '/shipping-returns']) {
      expect(map.has(p), p).toBe(true);
    }
    expect(map.get('/').title).toBe('Vanylla Godzylla | Official Site');
    expect(map.get('/music').title).toBe('Music | Vanylla Godzylla');
    const group = map.get('/').jsonLd[0];
    expect(group['@type']).toBe('MusicGroup');
    expect(group.sameAs).toEqual(['https://www.instagram.com/x/']);
    expect(group.foundingLocation).toBeUndefined(); // not stated in repo data
    const withHome = buildRoutes(fixtureInput({ hometown: 'Newark, DE' })).find((r) => r.path === '/').jsonLd[0];
    expect(withHome.foundingLocation).toEqual({ '@type': 'Place', name: 'Newark, DE', address: { '@type': 'PostalAddress', addressLocality: 'Newark', addressRegion: 'DE' } });
  });

  it('builds a song page (MusicRecording) and an album page (MusicAlbum)', () => {
    const song = map.get('/music/song-one');
    expect(song.title).toBe('Song </script> One | Vanylla Godzylla');
    expect(song.ogType).toBe('music.song');
    expect(song.image.url).toBe(`${SITE}/img/cover-960.webp`);
    expect(song.lastmod).toBe('2024-12-12');
    const ld = song.jsonLd[0];
    expect(ld['@type']).toBe('MusicRecording');
    expect(ld.byArtist.name).toBe('Vanylla Godzylla');
    expect(ld.datePublished).toBe('2024-12-12');
    expect(ld.inAlbum.url).toBe(`${SITE}/music/big-album`);
    expect(ld.sameAs).toEqual(['https://open.spotify.com/track/xyz']);

    const album = map.get('/music/big-album');
    expect(album.jsonLd[0]['@type']).toBe('MusicAlbum');
    expect(album.jsonLd[0].track[0].url).toBe(`${SITE}/music/song-one`);
  });

  it('builds a show page (MusicEvent) with offers and aliases pointing at the canonical slug', () => {
    const show = map.get('/shows/bobs-1-2');
    expect(show.title).toBe(`Bob's "Bar" & Grill — Jan 2, 2027 | Vanylla Godzylla`);
    expect(show.description).toContain('plays');
    expect(show.description).toContain('Get tickets.');
    expect(show.image.url).toBe(`${SITE}/img/poster-1280.webp`);
    expect(show.image.height).toBe(1920);
    expect(show.lastmod).toBeNull(); // future date is not a lastmod
    const ev = show.jsonLd[0];
    expect(ev['@type']).toBe('MusicEvent');
    expect(ev.startDate).toBe('2027-01-02');
    expect(ev.eventAttendanceMode).toBe('https://schema.org/OfflineEventAttendanceMode');
    expect(ev.location.address).toEqual({ '@type': 'PostalAddress', streetAddress: '123 Main St', addressLocality: 'Newark', addressRegion: 'DE' });
    expect(ev.offers.url).toBe('https://tickets.example.com/e?id=1&x=2');
    expect(ev.performer['@type']).toBe('MusicGroup');

    const alias = map.get('/shows/Bobs-Old');
    expect(alias.canonicalPath).toBe('/shows/bobs-1-2');
    expect(alias.sitemap).toBe(false);
    expect(map.has('/shows/has space')).toBe(false); // unsafe segment skipped

    const past = map.get('/shows/old-show');
    expect(past.description).toContain('Photos and video from the show.');
    expect(past.lastmod).toBe('2025-05-02');
    expect(past.jsonLd[0].offers).toBeUndefined();
  });

  it('builds merch Product + Offer with the price from cents', () => {
    const tee = map.get('/merch/Tee');
    const ld = tee.jsonLd[0];
    expect(ld['@type']).toBe('Product');
    expect(ld.offers).toMatchObject({ '@type': 'Offer', price: '25.00', priceCurrency: 'USD', availability: 'https://schema.org/InStock' });
    expect(tee.description).toContain('$25.00');
  });

  it('builds cover pages; thin ones (no video) stay out of the sitemap', () => {
    expect(map.get('/music/covers/allstar').image.url).toBe('https://i.ytimg.com/vi/0bbTDkS3O-0/hqdefault.jpg');
    expect(map.get('/music/covers/allstar').sitemap).toBe(true);
    expect(map.get('/music/covers/novideo').sitemap).toBe(false);
    expect(map.has('/music/covers/bad id')).toBe(false);
  });

  it('builds gallery detail pages and has no duplicate paths', () => {
    expect(map.has('/gallery/photos/old-show')).toBe(true);
    expect(map.has('/gallery/videos/old-show')).toBe(true);
    expect(new Set(routes.map((r) => r.path)).size).toBe(routes.length);
  });

  it('renders a full head whose JSON-LD parses and whose text is escaped', () => {
    const head = applyHeadTags('<html><head><title>x</title></head><body></body></html>', headForRoute(map.get('/shows/Bobs-Old'), SITE, 'Vanylla Godzylla'));
    expect(head).toContain('<link rel="canonical" href="https://www.vanyllagodzylla.com/shows/bobs-1-2" />');
    expect(head).toContain('<meta property="og:url" content="https://www.vanyllagodzylla.com/shows/bobs-1-2" />');
    expect(head).toContain('&quot;Bar&quot; &amp; Grill');
    const ld = head.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
    expect(JSON.parse(ld).offers.url).toBe('https://tickets.example.com/e?id=1&x=2');

    const songHead = applyHeadTags('<html><head></head><body></body></html>', headForRoute(map.get('/music/song-one'), SITE, 'Vanylla Godzylla'));
    expect((songHead.match(/<\/script>/g) || []).length).toBe(1);
    expect(JSON.parse(songHead.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).name).toBe('Song </script> One');
  });
});

describe('helpers', () => {
  it('resolveImage picks the largest WebP ≤ 1280 px, passes URLs through, and rejects unknown paths', () => {
    expect(resolveImage('/poster.png', { siteImages: IMAGES, siteUrl: SITE })).toMatchObject({ url: `${SITE}/img/poster-1280.webp`, width: 1280, height: 1920 });
    expect(resolveImage('https://x.test/a.jpg', { siteUrl: SITE }).url).toBe('https://x.test/a.jpg');
    expect(resolveImage('/unknown.png', { siteImages: IMAGES, siteUrl: SITE })).toBeNull();
  });

  it('isSafeSegment / fileForRoute', () => {
    expect(isSafeSegment('Swim-House-5-10')).toBe(true);
    expect(isSafeSegment('blitzkrieg bop')).toBe(false);
    expect(isSafeSegment('..')).toBe(false);
    expect(fileForRoute('/')).toBe('index.html');
    expect(fileForRoute('/music/frm')).toBe(['music', 'frm', 'index.html'].join(path.sep));
    expect(() => fileForRoute('/a/../b')).toThrow();
  });
});

describe('real site data', () => {
  const { all, upcoming, past } = getStaticShows(NOW);
  const releases = getStaticReleases();
  const byKey = new Map(legacyShows.filter((s) => s.legacyKey).map((s) => [s.legacyKey, s]));
  const routes = buildRoutes({
    siteUrl: SITE_URL, siteName: SITE_NAME, socialUrls: SOCIAL_LINKS.map((s) => s.url), now: NOW, siteImages,
    shows: { all, upcoming, past },
    releases: { releases: releases.releases, tracks: releases.tracks },
    merchItems, shippingCents: SHIPPING_FLAT_CENTS, covers: coverReleases,
    galleries: { photos: [{ key: 'deer-park-11-29', show: byKey.get('deer-park-11-29') }], videos: [] },
    helpers,
  });
  const sitemap = buildSitemap(routes, SITE_URL);
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

  it('sitemap lists the expected canonical URLs', () => {
    for (const p of ['/', '/music', '/shows', '/merch', '/music/nothing-left', '/music/frm', '/music/where-the-angels-burn', '/shows/dp-5-2', '/shows/swim', '/merch/SkullShirt', '/music/covers/allstar', '/gallery/photos/deer-park-11-29']) {
      expect(locs, p).toContain(p === '/' ? `${SITE_URL}/` : `${SITE_URL}${p}`);
    }
    expect(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
  });

  it('sitemap has no duplicates and no alias URLs', () => {
    expect(new Set(locs).size).toBe(locs.length);
    for (const alias of ['/shows/Swim-House-5-10', '/shows/deer-park-3-7', '/shows/dp-5-14', '/shows/Union-Fire-House']) {
      expect(locs).not.toContain(`${SITE_URL}${alias}`);
    }
    for (const l of locs) expect(l.startsWith(`${SITE_URL}/`)).toBe(true);
  });

  it('every route has a title, description, absolute image and parseable JSON-LD', () => {
    for (const r of routes) {
      expect(r.title, r.path).toMatch(/Vanylla Godzylla/);
      expect(r.description.length, r.path).toBeGreaterThan(20);
      expect(r.image.url, r.path).toMatch(/^https:\/\//);
      for (const block of r.jsonLd) expect(() => JSON.parse(JSON.stringify(block))).not.toThrow();
    }
    // alias pages exist and point at their canonical show
    const alias = routes.find((r) => r.path === '/shows/Swim-House-5-10');
    expect(alias.canonicalPath).toBe('/shows/swim');
  });
});
