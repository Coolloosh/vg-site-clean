// Pure manifest builders. Shapes are the contract in audit/09 §1:
//   index.json  → { version, generatedAt, albums: [{slug,title,date,cover: Photo,count,credit}] }
//   albums/<slug>.json → { slug,title,date,credit, photos: Photo[] }
//   Photo = { id, w, h, alt, caption, credit|null, lqip, src: { avif:{640,…}, webp:{…} } }
// Extra fields (kind, location, cover id, updatedAt) are additive and optional for clients.
import { audioKey, mediaKey } from './config.mjs';
import { stableStringify } from './util.mjs';

/**
 * @param {{md5:string, alt:string, caption:string, credit:string|null}} p
 * @param {{w:number,h:number,lqip:string|null,widths:number[],formats:string[]}} info
 * @param {(key:string)=>string} url
 */
export function buildPhoto(p, info, url) {
  const src = {};
  for (const fmt of info.formats) {
    src[fmt] = {};
    for (const w of info.widths) src[fmt][w] = url(mediaKey(p.md5, w, fmt));
  }
  return {
    id: p.md5,
    w: info.w,
    h: info.h,
    alt: p.alt,
    caption: p.caption || '',
    credit: p.credit ?? null,
    lqip: info.lqip ?? null,
    src,
  };
}

/** Build an album manifest; photos whose media failed/missing are left out (never reference a failed upload). */
export function buildAlbumManifest(album, media, url) {
  const photos = [];
  for (const p of album.photos) {
    const info = media[p.md5];
    if (!info || info.failed) continue;
    photos.push(buildPhoto(p, info, url));
  }
  return {
    slug: album.slug,
    title: album.title,
    date: album.date ?? null,
    location: album.location ?? null,
    kind: album.kind,
    credit: album.credit ?? null,
    cover: photos.find((ph) => ph.id === album.cover)?.id ?? photos[0]?.id ?? null,
    count: photos.length,
    photos,
  };
}

/** Compare manifests ignoring volatile fields. */
export function sameManifest(a, b) {
  if (!a || !b) return false;
  const strip = ({ updatedAt: _u, generatedAt: _g, version: _v, ...rest }) => rest;
  return stableStringify(strip(a)) === stableStringify(strip(b));
}

export function albumSortKey(a) {
  // Shows newest first, then other albums by title.
  return a.kind === 'show' && a.date ? `0-${String(99999999 - Number(a.date.replace(/-/g, ''))).padStart(8, '0')}` : `1-${(a.title || '').toLowerCase()}`;
}

export function buildIndex(albumManifests, { version, generatedAt }) {
  const albums = albumManifests
    .filter((a) => a && a.photos?.length)
    .sort((x, y) => (albumSortKey(x) < albumSortKey(y) ? -1 : albumSortKey(x) > albumSortKey(y) ? 1 : 0))
    .map((a) => ({
      slug: a.slug,
      title: a.title,
      date: a.date ?? null,
      location: a.location ?? null,
      kind: a.kind,
      credit: a.credit ?? null,
      count: a.photos.length,
      cover: a.photos.find((p) => p.id === a.cover) ?? a.photos[0],
    }));
  return { version, generatedAt, albums };
}

export function buildAudioManifest(tracks, audioMedia, url, { version, generatedAt }) {
  const out = [];
  for (const t of tracks) {
    const info = audioMedia[t.md5];
    if (!info || info.failed) continue;
    out.push({ id: t.md5, title: t.title, duration: info.duration ?? null, bytes: info.bytes ?? null, src: url(audioKey(t.md5)), type: 'audio/mp4' });
  }
  return { version, generatedAt, tracks: out };
}

/** All media ids referenced by a version snapshot. */
export function refsOfSnapshot(snapshot) {
  const ids = new Set();
  for (const a of Object.values(snapshot?.albums ?? {})) for (const p of a.photos ?? []) ids.add(p.id);
  for (const t of snapshot?.audio?.tracks ?? []) ids.add(t.id);
  return ids;
}

/** Minimal structural validation (used by tests and before writing). */
export function validatePhoto(p) {
  const errs = [];
  if (!/^[0-9a-f]{32}$/.test(p?.id ?? '')) errs.push('id must be an md5');
  if (!(p?.w > 0 && p?.h > 0)) errs.push('w/h must be positive');
  if (typeof p?.alt !== 'string' || !p.alt) errs.push('alt required');
  if (typeof p?.caption !== 'string') errs.push('caption must be a string');
  if (!(p?.credit === null || typeof p?.credit === 'string')) errs.push('credit must be string|null');
  if (!(p?.lqip === null || /^data:image\/webp;base64,/.test(p?.lqip ?? ''))) errs.push('lqip must be a webp data URI or null');
  for (const fmt of ['avif', 'webp']) {
    const m = p?.src?.[fmt];
    if (!m || !Object.keys(m).length) errs.push(`src.${fmt} missing`);
    else for (const [w, u] of Object.entries(m)) if (!(+w > 0) || typeof u !== 'string') errs.push(`src.${fmt}.${w} invalid`);
  }
  return errs;
}
