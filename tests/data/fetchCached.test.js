import { describe, it, expect, beforeEach } from 'vitest';
import { fetchJsonCached, readCache, writeCache, _resetInflight } from '../../src/data/fetchCached.js';

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m };
}
const okFetch = (body) => async () => ({ ok: true, status: 200, json: async () => body });

describe('fetchJsonCached', () => {
  beforeEach(() => _resetInflight());

  it('fetches, validates and caches', async () => {
    const storage = memoryStorage();
    const r = await fetchJsonCached('/api/x', { storage, fetchImpl: okFetch({ shows: [] }), validate: (d) => Array.isArray(d.shows) });
    expect(r).toMatchObject({ ok: true, fromCache: false });
    const r2 = await fetchJsonCached('/api/x', { storage, fetchImpl: async () => { throw new Error('should not fetch'); } });
    expect(r2).toMatchObject({ ok: true, fromCache: true });
  });

  it('expires the cache after the TTL', () => {
    const storage = memoryStorage();
    writeCache('k', { a: 1 }, { storage, now: 1000 });
    expect(readCache('k', { storage, now: 1000 + 60_000 })).toEqual({ a: 1 });
    expect(readCache('k', { storage, now: 1000 + 5 * 60_000 + 1 })).toBeNull();
  });

  it('never throws: HTTP errors, network errors, bad JSON, invalid shape, timeouts', async () => {
    const storage = memoryStorage();
    expect((await fetchJsonCached('/a', { storage, fetchImpl: async () => ({ ok: false, status: 500 }) })).ok).toBe(false);
    expect((await fetchJsonCached('/b', { storage, fetchImpl: async () => { throw new TypeError('Failed to fetch'); } })).ok).toBe(false);
    expect((await fetchJsonCached('/c', { storage, fetchImpl: async () => ({ ok: true, json: async () => { throw new SyntaxError('bad'); } }) })).ok).toBe(false);
    expect((await fetchJsonCached('/d', { storage, fetchImpl: okFetch({ nope: 1 }), validate: (d) => Array.isArray(d.shows) })).ok).toBe(false);
    const slow = (url, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
    const t = await fetchJsonCached('/e', { storage, fetchImpl: slow, timeoutMs: 20 });
    expect(t.ok).toBe(false);
    expect(t.error).toMatch(/timeout/);
  });

  it('works without storage (SSR / private mode) and shares one in-flight request', async () => {
    let calls = 0;
    const fetchImpl = async () => { calls += 1; return { ok: true, json: async () => ({ shows: [] }) }; };
    const [a, b] = await Promise.all([
      fetchJsonCached('/shared', { storage: null, fetchImpl }),
      fetchJsonCached('/shared', { storage: null, fetchImpl }),
    ]);
    expect(a.ok && b.ok).toBe(true);
    expect(calls).toBe(1);
  });
});
