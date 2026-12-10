// Pure diff / lifecycle logic for media:publish.
import { PURGE_GRACE_DAYS } from './config.mjs';
import { nameKey } from './util.mjs';

/**
 * Compare planned albums with what is currently published.
 * @param {Array} planned   albums from planAlbums()
 * @param {{albums?: Record<string, {photos?: Array<{id:string}>}>}} currentManifests  slug → album manifest
 * @param {{albums?: Record<string, {files?: Record<string,string>}>}} state  previous run state
 * @param {{only?: string|null}} [opts]  restrict to one album slug (others untouched)
 */
export function diffAlbums(planned, currentManifests = {}, state = {}, opts = {}) {
  const only = opts.only ?? null;
  const result = [];
  const plannedSlugs = new Set(planned.map((a) => a.slug));
  for (const album of planned) {
    if (only && album.slug !== only) continue;
    const cur = currentManifests[album.slug];
    const curIds = new Set((cur?.photos ?? []).map((p) => p.id));
    const newIds = new Set(album.photos.map((p) => p.md5));
    const prevFiles = state.albums?.[album.slug]?.files ?? {};
    const added = [...newIds].filter((id) => !curIds.has(id));
    const removed = [...curIds].filter((id) => !newIds.has(id));
    const replaced = [];
    for (const p of album.photos) {
      const k = nameKey(album.slug, p.relName);
      if (prevFiles[k] && prevFiles[k] !== p.md5) replaced.push({ name: p.relName, from: prevFiles[k], to: p.md5 });
    }
    const orderChanged = !!cur && !added.length && !removed.length
      && (cur.photos ?? []).map((p) => p.id).join(',') !== album.photos.map((p) => p.md5).join(',');
    result.push({
      slug: album.slug,
      status: !cur ? 'new' : added.length || removed.length ? 'changed' : 'unchanged',
      added, removed, replaced, orderChanged,
    });
  }
  for (const slug of Object.keys(currentManifests)) {
    if (only && slug !== only) continue;
    if (!plannedSlugs.has(slug)) {
      result.push({ slug, status: 'removed', added: [], removed: (currentManifests[slug].photos ?? []).map((p) => p.id), replaced: [], orderChanged: false });
    }
  }
  return result;
}

/** md5s that need derivatives generated (not already known/published). */
export function mediaToEncode(planned, knownMedia, opts = {}) {
  const only = opts.only ?? null;
  const need = new Set();
  for (const a of planned) {
    if (only && a.slug !== only) continue;
    for (const p of a.photos) if (!knownMedia[p.md5] || knownMedia[p.md5].purgedAt) need.add(p.md5);
  }
  return [...need];
}

/**
 * Track derivatives that are no longer referenced. Never deletes immediately:
 * mark `removedAt`, and purge only after the grace period AND when no retained
 * manifest version (rollback target) still references them.
 * @returns {{media: object, marked: string[], restored: string[], purge: string[]}}
 */
export function updateMediaLifecycle(media, referenced, retainedRefs, now = new Date(), graceDays = PURGE_GRACE_DAYS) {
  const next = {};
  const marked = [];
  const restored = [];
  const purge = [];
  const cutoff = now.getTime() - graceDays * 86400000;
  for (const [id, info] of Object.entries(media)) {
    if (referenced.has(id)) {
      if (info.removedAt) restored.push(id);
      const { removedAt: _r, ...rest } = info;
      next[id] = rest;
    } else if (!info.removedAt) {
      marked.push(id);
      next[id] = { ...info, removedAt: now.toISOString() };
    } else if (Date.parse(info.removedAt) < cutoff && !retainedRefs.has(id)) {
      purge.push(id);
    } else {
      next[id] = info;
    }
  }
  return { media: next, marked, restored, purge };
}

/** Name → md5 map stored in state (names hashed so they never become public). */
export function fileMapFor(album) {
  return Object.fromEntries(album.photos.map((p) => [nameKey(album.slug, p.relName), p.md5]));
}
