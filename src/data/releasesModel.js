// Pure release-model helpers (no React). Safe to import from Node scripts.
//
// Input: §1 Release from GET /api/releases
//   { id, slug, title, type, releaseDate, artwork:{url,width,height}[], spotifyUrl, totalTracks,
//     tracks?: {title, durationMs, spotifyUrl}[], source }
//
// Output (site model):
//   SiteRelease = { id, slug, title, type, releaseDate, artwork[], artworkUrl, cover, spotifyUrl,
//                   spotifyLink, totalTracks, tracks: SiteTrack[], blurb, source }
//   SiteTrack   = { id /*= slug*/, slug, title, trackNumber, durationMs, spotifyUrl, spotifyLink,
//                   spotifyId, releaseSlug, releaseTitle, releaseType, releaseDate, artworkUrl,
//                   cover, youtubeId, lyrics, blurb, appearsOn: string[], source, kind: "track" }
//   SiteTrack is a superset of the old musicData entry (id, title, cover, youtubeId, spotifyLink,
//   lyrics), so a page that rendered `originalReleases.find(r => r.id === id)` can render it.
import { originalReleases, ALBUM_WHERE_THE_ANGELS_BURN } from '../musicData.js';
import { knownMissingReleases } from './staticReleases.js';
import { releaseExtras as defaultExtras } from './releaseExtras.js';
import { trackSlugOverrides, titleSlugOverrides, releaseSlugOverrides } from './slugOverrides.js';
import { slugify } from './showsModel.js';

export { slugify };

/** "(Like It's) Cocaine" → "cocaine"; "Nothing Left - Remastered" → "nothing left". */
export function normalizeTitle(title) {
  return String(title ?? '')
    .toLowerCase()
    .replace(/[‘’`]/g, "'")
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/\s+-\s+.*$/, '')
    .replace(/'/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function spotifyIdFromUrl(url) {
  const m = String(url || '').match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(?:track|album)\/([A-Za-z0-9]+)/);
  return m ? m[1] : null;
}

export function trackSlugFor({ title, spotifyId }) {
  if (spotifyId && trackSlugOverrides[spotifyId]) return trackSlugOverrides[spotifyId];
  const norm = normalizeTitle(title);
  if (norm && titleSlugOverrides[norm]) return titleSlugOverrides[norm];
  return slugify(title) || null;
}

export function releaseSlugFor({ id, title, slug }) {
  if (id && releaseSlugOverrides[id]) return releaseSlugOverrides[id];
  // The API already de-duplicates slugs (e.g. a title-track single gets "<title>-single").
  return slug || slugify(title) || null;
}

const DATE_RE = /^\d{4}(-\d{2}(-\d{2})?)?$/;
/** Spotify release dates can be "2024", "2024-12" or "2024-12-12" → always YYYY-MM-DD (or null). */
export function normalizeReleaseDate(d) {
  if (!d || !DATE_RE.test(String(d))) return null;
  const [y, m = '01', day = '01'] = String(d).split('-');
  return `${y}-${m}-${day}`;
}

export function pickArtworkUrl(artwork, target = 640) {
  const list = (Array.isArray(artwork) ? artwork : []).filter((a) => a && a.url);
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => (a.width || 0) - (b.width || 0));
  return (sorted.find((a) => (a.width || 0) >= target) || sorted[sorted.length - 1]).url;
}

const VALID_TYPES = new Set(['album', 'single', 'ep', 'compilation']);

function makeTrack(t, release, extra = {}) {
  const spotifyUrl = t.spotifyUrl || t.spotifyLink || null;
  const spotifyId = t.spotifyId || spotifyIdFromUrl(spotifyUrl);
  const slug = t.slug || trackSlugFor({ title: t.title, spotifyId });
  return {
    id: slug,
    slug,
    title: t.title || '',
    trackNumber: t.trackNumber ?? null,
    durationMs: t.durationMs ?? null,
    spotifyUrl,
    spotifyLink: spotifyUrl,
    spotifyId,
    releaseSlug: release.slug,
    releaseTitle: release.title,
    releaseType: release.type,
    releaseDate: release.releaseDate,
    artworkUrl: release.artworkUrl,
    cover: t.cover || release.cover || release.artworkUrl || null,
    youtubeId: t.youtubeId || null,
    lyrics: t.lyrics || null,
    blurb: t.blurb || null,
    appearsOn: [release.slug],
    source: t.source || release.source,
    kind: 'track',
    ...extra,
  };
}

/** Map one §1 Release from the API to a SiteRelease (tracks mapped, no extras yet). */
export function mapSpotifyRelease(r) {
  if (!r || !r.title) return null;
  const type = VALID_TYPES.has(String(r.type).toLowerCase()) ? String(r.type).toLowerCase() : 'single';
  const artwork = Array.isArray(r.artwork) ? r.artwork.filter((a) => a && a.url) : [];
  const artworkUrl = pickArtworkUrl(artwork);
  const release = {
    id: r.id || null,
    slug: releaseSlugFor({ id: r.id, title: r.title, slug: r.slug }),
    title: r.title,
    type,
    releaseDate: normalizeReleaseDate(r.releaseDate),
    artwork,
    artworkUrl,
    cover: artworkUrl,
    spotifyUrl: r.spotifyUrl || null,
    spotifyLink: r.spotifyUrl || null,
    totalTracks: r.totalTracks ?? (Array.isArray(r.tracks) ? r.tracks.length : null),
    tracks: [],
    blurb: null,
    source: r.source || 'spotify',
  };
  const rawTracks = Array.isArray(r.tracks) && r.tracks.length
    ? r.tracks
    : (type === 'single' || release.totalTracks === 1)
      ? [{ title: r.title, spotifyUrl: r.spotifyUrl }]
      : [];
  release.tracks = rawTracks.map((t, i) => makeTrack({ ...t, trackNumber: t.trackNumber ?? i + 1 }, release));
  if (type === 'single' && release.tracks.length === 1 && normalizeTitle(release.tracks[0].title) === normalizeTitle(release.title)) {
    // A single's song page uses the release slug (e.g. /music/frm) unless a legacy slug exists.
    const t = release.tracks[0];
    if (!trackSlugOverrides[t.spotifyId] && !titleSlugOverrides[normalizeTitle(t.title)]) {
      t.slug = release.slug; t.id = release.slug;
    }
  }
  return release;
}

/** Static fallback: musicData album + the releases Spotify has that musicData doesn't. */
export function buildStaticReleaseList() {
  const album = {
    id: ALBUM_WHERE_THE_ANGELS_BURN.id,
    title: ALBUM_WHERE_THE_ANGELS_BURN.title,
    type: ALBUM_WHERE_THE_ANGELS_BURN.type,
    releaseDate: ALBUM_WHERE_THE_ANGELS_BURN.releaseDate,
    artwork: [],
    spotifyUrl: ALBUM_WHERE_THE_ANGELS_BURN.spotifyLink,
    totalTracks: originalReleases.length,
    source: 'static',
  };
  const albumRelease = mapSpotifyRelease(album);
  albumRelease.cover = ALBUM_WHERE_THE_ANGELS_BURN.cover;
  albumRelease.tracks = originalReleases.map((t, i) => makeTrack({
    slug: t.id, // legacy id is the URL: never re-derive it
    title: t.title,
    trackNumber: t.trackNumber ?? i + 1,
    spotifyUrl: t.spotifyLink,
    cover: t.cover,
    youtubeId: t.youtubeId,
    lyrics: t.lyrics,
    source: 'static',
  }, albumRelease));

  const singles = knownMissingReleases.map((k) => {
    const rel = mapSpotifyRelease({
      id: null,
      title: k.title,
      type: k.type,
      releaseDate: k.releaseDate,
      artwork: k.artwork,
      spotifyUrl: k.spotifyUrl,
      totalTracks: 1,
      tracks: [{ title: k.title, spotifyUrl: k.spotifyUrl }],
      source: 'static',
    });
    rel.id = `static:${rel.slug}`;
    rel.tracks.forEach((t) => {
      t.source = 'static';
      if (!trackSlugOverrides[t.spotifyId] && !titleSlugOverrides[normalizeTitle(t.title)]) { t.slug = rel.slug; t.id = rel.slug; }
    });
    return rel;
  });
  return [albumRelease, ...singles];
}

function trackIds(release) {
  return new Set(release.tracks.map((t) => t.spotifyId).filter(Boolean));
}

function sameRelease(a, b) {
  if (a.id && b.id && a.id === b.id) return true;
  if (normalizeTitle(a.title) && normalizeTitle(a.title) === normalizeTitle(b.title) && a.type === b.type) return true;
  // A static single matched by its track's Spotify id.
  if (a.tracks.length === 1 && b.tracks.length === 1) {
    const ia = trackIds(a); const ib = trackIds(b);
    for (const x of ia) if (ib.has(x)) return true;
  }
  return false;
}

function sameTrack(a, b) {
  if (a.spotifyId && b.spotifyId) return a.spotifyId === b.spotifyId || a.slug === b.slug;
  return a.slug === b.slug || normalizeTitle(a.title) === normalizeTitle(b.title);
}

function mergeRelease(api, stat) {
  const out = {
    ...stat,
    ...api,
    id: api.id || stat.id,
    slug: stat.slug, // keep the existing URL
    cover: stat.cover && !/^https?:/.test(stat.cover) ? stat.cover : (api.cover || stat.cover),
    artwork: api.artwork.length ? api.artwork : stat.artwork,
    artworkUrl: api.artworkUrl || stat.artworkUrl,
    releaseDate: api.releaseDate || stat.releaseDate,
    source: api.source,
  };
  const relInfo = { slug: out.slug, title: out.title, type: out.type, releaseDate: out.releaseDate, artworkUrl: out.artworkUrl, source: out.source };
  const merged = [];
  const used = new Set();
  for (const t of api.tracks) {
    const idx = stat.tracks.findIndex((s, i) => !used.has(i) && sameTrack(t, s));
    const s = idx >= 0 ? stat.tracks[idx] : null;
    if (idx >= 0) used.add(idx);
    merged.push({
      ...(s || {}),
      ...t,
      id: s ? s.slug : t.slug,
      slug: s ? s.slug : t.slug,
      cover: (s && s.cover) || t.cover,
      youtubeId: t.youtubeId || s?.youtubeId || null,
      lyrics: t.lyrics || s?.lyrics || null,
      blurb: t.blurb || s?.blurb || null,
      releaseSlug: relInfo.slug, releaseTitle: relInfo.title, releaseType: relInfo.type,
      releaseDate: relInfo.releaseDate, artworkUrl: relInfo.artworkUrl, appearsOn: [relInfo.slug],
    });
  }
  // Static tracks the API didn't list (or API returned no tracks): keep them so URLs survive.
  stat.tracks.forEach((s, i) => {
    if (!used.has(i)) merged.push({ ...s, releaseSlug: relInfo.slug, releaseTitle: relInfo.title, releaseType: relInfo.type, releaseDate: relInfo.releaseDate, artworkUrl: relInfo.artworkUrl || s.artworkUrl, appearsOn: [relInfo.slug] });
  });
  out.tracks = merged;
  return out;
}

function applyExtras(releases, extras) {
  const get = (...keys) => keys.map((k) => (k ? extras[k] : null)).find((e) => e && typeof e === 'object') || {};
  return releases.map((r) => {
    const re = get(r.slug, r.id);
    const rel = { ...r, blurb: re.blurb || r.blurb || null, cover: re.cover || r.cover || r.artworkUrl || null };
    rel.tracks = r.tracks.map((t) => {
      const te = get(t.slug, t.spotifyId);
      return {
        ...t,
        lyrics: te.lyrics || t.lyrics || null,
        youtubeId: te.youtubeId || t.youtubeId || null,
        blurb: te.blurb || t.blurb || null,
        cover: te.cover || t.cover || rel.cover || null,
      };
    });
    return rel;
  });
}

function byDateDesc(a, b) {
  const da = a.releaseDate || '0000-00-00';
  const db = b.releaseDate || '0000-00-00';
  if (da !== db) return da < db ? 1 : -1;
  return String(a.title).localeCompare(String(b.title));
}

/**
 * Merge API releases with the static list. API wins for facts (title, type, date, artwork,
 * Spotify link); static keeps slugs (URLs), local covers, lyrics and YouTube IDs.
 * Static releases the API doesn't return are kept. Extras applied last. Sorted newest first.
 */
export function mergeReleases(apiReleases = [], staticReleases = buildStaticReleaseList(), extras = defaultExtras) {
  const mapped = (apiReleases || []).map(mapSpotifyRelease).filter(Boolean);
  const out = [];
  const usedStatic = new Set();
  for (const api of mapped) {
    const idx = staticReleases.findIndex((s, i) => !usedStatic.has(i) && sameRelease(api, s));
    if (idx >= 0) { usedStatic.add(idx); out.push(mergeRelease(api, staticReleases[idx])); } else out.push(api);
  }
  staticReleases.forEach((s, i) => { if (!usedStatic.has(i)) out.push(s); });
  // Dedupe releases by slug (first wins).
  const seen = new Set();
  const unique = out.filter((r) => (r.slug && !seen.has(r.slug) ? seen.add(r.slug) : false));
  return applyExtras(unique, extras || {}).sort(byDateDesc);
}

/** Song pages: one per slug. A song on several releases belongs to its earliest release. */
export function collectTracks(releases) {
  const ordered = [...releases].sort((a, b) => -byDateDesc(a, b)); // oldest first
  const bySlug = new Map();
  for (const r of ordered) {
    for (const t of r.tracks) {
      if (!t.slug) continue;
      if (bySlug.has(t.slug)) {
        const prev = bySlug.get(t.slug);
        bySlug.set(t.slug, {
          ...prev,
          appearsOn: [...new Set([...prev.appearsOn, r.slug])],
          lyrics: prev.lyrics || t.lyrics, youtubeId: prev.youtubeId || t.youtubeId, blurb: prev.blurb || t.blurb,
        });
      } else bySlug.set(t.slug, t);
    }
  }
  // Display order: newest release first, then track number.
  const releaseOrder = new Map(releases.map((r, i) => [r.slug, i]));
  return [...bySlug.values()].sort((a, b) =>
    (releaseOrder.get(a.releaseSlug) ?? 1e9) - (releaseOrder.get(b.releaseSlug) ?? 1e9) ||
    (a.trackNumber ?? 0) - (b.trackNumber ?? 0));
}

export function selectLatest(releases) {
  return [...(releases || [])].filter((r) => r.releaseDate).sort(byDateDesc)[0] || null;
}

/** View used by both the hook and build scripts. */
export function buildReleasesView(apiReleases = [], source = 'static') {
  const releases = mergeReleases(apiReleases);
  const tracks = collectTracks(releases);
  const trackMap = new Map(tracks.map((t) => [t.slug, t]));
  const releaseMap = new Map(releases.map((r) => [r.slug, { ...r, kind: 'release' }]));
  const bySlug = (slug) => {
    if (!slug) return null;
    return trackMap.get(slug) || releaseMap.get(slug) || null;
  };
  return { releases, tracks, latest: selectLatest(releases), bySlug, source };
}

/** Non-hook access for build-time scripts (prerender, sitemap, validation). Static data only. */
export function getStaticReleases() {
  return buildReleasesView([], 'static');
}

export function releasesFromApiPayload(payload) {
  if (!payload || !Array.isArray(payload.releases)) return [];
  return payload.releases.filter((r) => r && r.title);
}
