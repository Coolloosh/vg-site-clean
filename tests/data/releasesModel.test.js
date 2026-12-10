import { describe, it, expect } from 'vitest';
import { originalReleases } from '../../src/musicData.js';
import {
  getStaticReleases, buildReleasesView, normalizeTitle, mapSpotifyRelease, selectLatest,
  normalizeReleaseDate, mergeReleases, buildStaticReleaseList,
} from '../../src/data/releasesModel.js';

const ALBUM_API = {
  id: '2138PDwIbHrWitAecJMAz3', slug: 'whatever', title: 'Where The Angels Burn', type: 'album',
  releaseDate: '2024-12-12', artwork: [{ url: 'https://img/640.jpg', width: 640, height: 640 }, { url: 'https://img/64.jpg', width: 64, height: 64 }],
  spotifyUrl: 'https://open.spotify.com/album/2138PDwIbHrWitAecJMAz3', totalTracks: 12, source: 'spotify',
};
const TRACK_IDS = {
  'Nothing Left': '0fIvbdXBA3g2xlSPWlSJw5', 'Two Weeks Past': '0I6N2xDrVjGIrKGr9wLST5',
  'Flies of Desire': '0k409Atjrca50Z3Xh1yqjM', 'So Naive': '1SM23CcbZiPr9cLLuAIp5G',
  'All of Your Life': '3NIZkTgcbwptZqnA308HYh', 'Circling Vultures': '7BuAjUubEWjLHx1BseA6gu',
  "(Like It's) Cocaine": '2jVaqY1aG3MfcU9rHK96Ti', 'My Own Inferno': '54efmELdOMhPsiwzobib46',
  'Til I Come Down': '5zCpNXjqO0pq06SFwqBwJv', 'God Complex': '7KIr2oyJw3TLnvokbcwgdg',
  'Air Raid': '6zrr0PA7eQfirXAYKQR2qP', Virginia: '3w9lUzpN7624leB4x2wC24',
};
const albumWithTracks = (titleFn = (t) => t, idFn = (t) => TRACK_IDS[t]) => ({
  ...ALBUM_API,
  tracks: Object.keys(TRACK_IDS).map((t) => ({ title: titleFn(t), durationMs: 200000, spotifyUrl: `https://open.spotify.com/track/${idFn(t)}` })),
});

describe('release slug mapping preserves every legacy /music/:releaseId', () => {
  it('static fallback has a page for every musicData id', () => {
    const { bySlug } = getStaticReleases();
    for (const r of originalReleases) {
      const page = bySlug(r.id);
      expect(page, r.id).toBeTruthy();
      expect(page.title).toBe(r.title);
      expect(page.spotifyLink).toBe(r.spotifyLink);
      expect(page.lyrics).toBe(r.lyrics);
      expect(page.youtubeId).toBe(r.youtubeId);
    }
  });

  it('API album with Spotify track IDs maps every track to its legacy id', () => {
    const { bySlug, tracks } = buildReleasesView([albumWithTracks()], 'spotify');
    for (const r of originalReleases) {
      const page = bySlug(r.id);
      expect(page, r.id).toBeTruthy();
      expect(page.durationMs).toBe(200000);
      expect(page.lyrics).toBe(r.lyrics); // extras survive
      expect(page.cover).toBe(r.cover); // legacy local artwork survives
    }
    expect(new Set(tracks.map((t) => t.slug)).size).toBe(tracks.length);
  });

  it('maps by normalized title when Spotify IDs are unknown (e.g. re-delivered tracks)', () => {
    const view = buildReleasesView([albumWithTracks((t) => `${t} - Remastered`, () => 'unknownid000')], 'spotify');
    for (const r of originalReleases) expect(view.bySlug(r.id), r.id).toBeTruthy();
    expect(view.tracks.filter((t) => t.releaseSlug === 'where-the-angels-burn')).toHaveLength(12);
  });

  it('keeps legacy pages when the API album has no track list', () => {
    const { bySlug } = buildReleasesView([ALBUM_API], 'spotify');
    for (const r of originalReleases) expect(bySlug(r.id), r.id).toBeTruthy();
    expect(bySlug('where-the-angels-burn').artworkUrl).toBe('https://img/640.jpg');
  });

  it('normalizes titles', () => {
    expect(normalizeTitle("(Like It's) Cocaine")).toBe('cocaine');
    expect(normalizeTitle('Nothing Left - Remastered 2025')).toBe('nothing left');
    expect(normalizeTitle('Til I Come Down')).toBe('til i come down');
  });
});

describe('new releases', () => {
  it('static fallback includes FRM, 111 and Beautiful Tragedy (Saboteur)', () => {
    const { bySlug, releases } = getStaticReleases();
    expect(bySlug('frm').releaseDate).toBe('2025-12-30');
    expect(bySlug('111').releaseDate).toBe('2026-04-27');
    expect(bySlug('beautiful-tragedy-saboteur').releaseDate).toBe('2026-08-14');
    expect(releases.every((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.releaseDate))).toBe(true);
  });

  it('a brand-new Spotify single gets slugify(title) and becomes latest', () => {
    const view = buildReleasesView([{ id: 'zzz', title: 'Brand New Song!', type: 'single', releaseDate: '2027-03-01', artwork: [], spotifyUrl: 'https://open.spotify.com/album/zzz', totalTracks: 1, source: 'spotify' }], 'spotify');
    expect(view.latest.slug).toBe('brand-new-song');
    expect(view.bySlug('brand-new-song').kind).toBe('track');
    expect(view.releases[0].slug).toBe('brand-new-song');
  });

  it('an API single matches its static fallback entry (no duplicate)', () => {
    const view = buildReleasesView([{ id: 'frmid', title: 'FRM', type: 'single', releaseDate: '2025-12-30', artwork: [], spotifyUrl: 'https://open.spotify.com/album/frmid', totalTracks: 1, source: 'spotify' }], 'spotify');
    expect(view.releases.filter((r) => r.slug === 'frm')).toHaveLength(1);
    expect(view.bySlug('frm').releaseSlug).toBe('frm');
  });
});

describe('latest-release selection', () => {
  it('picks the newest date regardless of input order', () => {
    expect(selectLatest([{ title: 'a', releaseDate: '2024-12-12' }, { title: 'b', releaseDate: '2026-08-14' }, { title: 'c', releaseDate: '2025-12-30' }]).title).toBe('b');
    expect(selectLatest([{ title: 'x', releaseDate: null }])).toBeNull();
    expect(selectLatest([])).toBeNull();
  });
  it('static latest is Beautiful Tragedy (Saboteur); releases are sorted newest first', () => {
    const { latest, releases } = getStaticReleases();
    expect(latest.slug).toBe('beautiful-tragedy-saboteur');
    const dates = releases.map((r) => r.releaseDate);
    expect([...dates].sort().reverse()).toEqual(dates);
  });
});

describe('helpers', () => {
  it('normalizes Spotify date precision', () => {
    expect(normalizeReleaseDate('2024')).toBe('2024-01-01');
    expect(normalizeReleaseDate('2024-12')).toBe('2024-12-01');
    expect(normalizeReleaseDate('2024-12-12')).toBe('2024-12-12');
    expect(normalizeReleaseDate('soon')).toBeNull();
  });
  it('mapSpotifyRelease tolerates junk', () => {
    expect(mapSpotifyRelease(null)).toBeNull();
    expect(mapSpotifyRelease({ title: 'X', type: 'weird' }).type).toBe('single');
    expect(mergeReleases([null, {}], buildStaticReleaseList(), {})).toHaveLength(4);
  });
  it('extras are applied by slug', () => {
    const rel = mergeReleases([], buildStaticReleaseList(), { frm: { lyrics: 'la la', youtubeId: 'abcdefghijk' } });
    const frm = rel.find((r) => r.slug === 'frm');
    expect(frm.tracks[0].lyrics).toBe('la la');
    expect(frm.tracks[0].youtubeId).toBe('abcdefghijk');
  });
});

describe('API slugs', () => {
  it('keeps the API de-duplicated slug so a title-track single and its album both survive', () => {
    const view = buildReleasesView([
      { id: 'alb', slug: 'big-night', title: 'Big Night', type: 'album', releaseDate: '2027-05-01', artwork: [], spotifyUrl: 'https://open.spotify.com/album/alb', totalTracks: 2, tracks: [{ title: 'Big Night', spotifyUrl: 'https://open.spotify.com/track/t1' }, { title: 'Other', spotifyUrl: 'https://open.spotify.com/track/t2' }], source: 'spotify' },
      { id: 'sng', slug: 'big-night-single', title: 'Big Night', type: 'single', releaseDate: '2027-03-01', artwork: [], spotifyUrl: 'https://open.spotify.com/album/sng', totalTracks: 1, source: 'spotify' },
    ], 'spotify');
    expect(view.releases.map((r) => r.slug)).toEqual(expect.arrayContaining(['big-night', 'big-night-single']));
    expect(view.latest.slug).toBe('big-night');
    // The song page for the single is reachable by its own slug.
    expect(view.bySlug('big-night-single')).toBeTruthy();
  });
});
