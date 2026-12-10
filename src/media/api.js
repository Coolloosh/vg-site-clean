// Runtime media manifests (written by scripts/media-publish.mjs) — contract: audit/09 §1.
//   ${VITE_MEDIA_BASE_URL}/manifests/index.json
//   ${VITE_MEDIA_BASE_URL}/manifests/albums/<slug>.json
//   ${VITE_MEDIA_BASE_URL}/manifests/audio.json
// When VITE_MEDIA_BASE_URL is unset every getter resolves to null, and callers fall back
// to the legacy galleries. If a fetch fails, an optional build-time snapshot
// (src/media/manifest-snapshot.json, written by `media-publish --snapshot`) is used.

const DEFAULT_TIMEOUT_MS = 8000;

// import.meta.glob resolves to {} when the snapshot file does not exist (no build error).
const snapshotModules = import.meta.glob('./manifest-snapshot.json', { eager: true, import: 'default' });
const snapshot = Object.values(snapshotModules)[0] ?? null;

const cache = new Map(); // url -> Promise<json>

export function mediaBaseUrl() {
  const base = import.meta.env?.VITE_MEDIA_BASE_URL;
  return base ? String(base).replace(/\/+$/, '') : null;
}

export const isMediaConfigured = () => mediaBaseUrl() !== null;

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,120}$/;

async function fetchJson(url, { timeoutMs = DEFAULT_TIMEOUT_MS, fetchImpl = globalThis.fetch } = {}) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl(url, { signal: ctrl?.signal, headers: { Accept: 'application/json' } });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.json();
  } catch (err) {
    if (err?.name === 'AbortError') throw new Error(`Timed out after ${timeoutMs} ms: ${url}`, { cause: err });
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function cached(url, fallback, opts) {
  if (!cache.has(url)) {
    const p = fetchJson(url, opts).catch((err) => {
      cache.delete(url); // allow retry on the next call
      if (fallback !== undefined && fallback !== null) return fallback;
      throw err;
    });
    cache.set(url, p);
  }
  return cache.get(url);
}

/** @returns {Promise<null | {version, generatedAt, albums: Array}>} */
export function getAlbumIndex(opts) {
  const base = mediaBaseUrl();
  if (!base) return Promise.resolve(null);
  return cached(`${base}/manifests/index.json`, snapshot?.index, opts);
}

/** @returns {Promise<null | {slug,title,date,credit,photos: Array}>} null when unconfigured or unknown slug. */
export function getAlbum(slug, opts) {
  const base = mediaBaseUrl();
  if (!base || !slug) return Promise.resolve(null);
  if (!SLUG_RE.test(slug)) return Promise.resolve(null);
  return cached(`${base}/manifests/albums/${slug}.json`, snapshot?.albums?.[slug], opts);
}

/** @returns {Promise<null | {tracks: Array<{id,title,duration,src,type}>}>} */
export function getAudioManifest(opts) {
  const base = mediaBaseUrl();
  if (!base) return Promise.resolve(null);
  return cached(`${base}/manifests/audio.json`, snapshot?.audio, opts);
}

/** Synchronous peek at already-resolved data (or the snapshot) for first paint. */
export function peekSnapshot() {
  return snapshot;
}

/** Test hook. */
export function _clearMediaCache() {
  cache.clear();
}
