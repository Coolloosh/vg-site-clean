// Small fetch helper shared by useShows / useReleases.
// - AbortController with a timeout (default 8 s)
// - sessionStorage cache (default 5 min), silently skipped when storage is unavailable
// - one in-flight request per URL, shared by every component that mounts the hook
// - NEVER throws: resolves to { ok: true, data, fromCache } or { ok: false, error }
// Everything is injectable so it can be unit-tested in Node.

const inflight = new Map();

function getStorage(storage) {
  if (storage !== undefined) return storage;
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function readCache(key, { storage, ttlMs = 5 * 60 * 1000, now = Date.now() } = {}) {
  const store = getStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (!entry || typeof entry.t !== 'number' || now - entry.t > ttlMs || now < entry.t) return null;
    return entry.data ?? null;
  } catch {
    return null;
  }
}

export function writeCache(key, data, { storage, now = Date.now() } = {}) {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify({ t: now, data }));
  } catch {
    /* quota / private mode: ignore */
  }
}

export async function fetchJsonCached(url, {
  cacheKey = `vg:cache:${url}`,
  ttlMs = 5 * 60 * 1000,
  timeoutMs = 8000,
  storage,
  fetchImpl = typeof fetch === 'function' ? fetch : null,
  validate = () => true,
  now = () => Date.now(),
} = {}) {
  const cached = readCache(cacheKey, { storage, ttlMs, now: now() });
  if (cached && validate(cached)) return { ok: true, data: cached, fromCache: true };
  if (!fetchImpl) return { ok: false, error: 'fetch unavailable' };

  if (inflight.has(cacheKey)) return inflight.get(cacheKey);

  const run = (async () => {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetchImpl(url, {
        signal: controller?.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res || !res.ok) return { ok: false, error: `HTTP ${res ? res.status : 'error'}` };
      const data = await res.json();
      if (!validate(data)) return { ok: false, error: 'invalid response' };
      writeCache(cacheKey, data, { storage, now: now() });
      return { ok: true, data, fromCache: false };
    } catch (err) {
      const aborted = err && (err.name === 'AbortError' || controller?.signal?.aborted);
      return { ok: false, error: aborted ? `timeout after ${timeoutMs} ms` : (err?.message || 'network error') };
    } finally {
      if (timer) clearTimeout(timer);
      inflight.delete(cacheKey);
    }
  })();

  inflight.set(cacheKey, run);
  return run;
}

/** Test helper. */
export function _resetInflight() {
  inflight.clear();
}
