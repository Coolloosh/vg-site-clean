import { afterEach, describe, expect, it, vi } from 'vitest';
import { _clearMediaCache, getAlbum, getAlbumIndex, isMediaConfigured } from '../../src/media/api.js';

afterEach(() => _clearMediaCache());

describe('media api', () => {
  it('returns null when VITE_MEDIA_BASE_URL is unset (legacy fallback)', async () => {
    vi.stubEnv('VITE_MEDIA_BASE_URL', '');
    expect(isMediaConfigured()).toBe(false);
    expect(await getAlbumIndex()).toBeNull();
    expect(await getAlbum('2026-01-17-x')).toBeNull();
  });

  it('fetches manifests from the base URL and caches them', async () => {
    vi.stubEnv('VITE_MEDIA_BASE_URL', 'https://cdn.test/');
    const fetchImpl = vi.fn(async (url) => ({ ok: true, status: 200, json: async () => ({ url }) }));
    expect(await getAlbumIndex({ fetchImpl })).toEqual({ url: 'https://cdn.test/manifests/index.json' });
    await getAlbumIndex({ fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(await getAlbum('2026-01-17-deer-park', { fetchImpl })).toEqual({ url: 'https://cdn.test/manifests/albums/2026-01-17-deer-park.json' });
  });

  it('rejects unsafe slugs, maps 404 to null, retries after errors, times out', async () => {
    vi.stubEnv('VITE_MEDIA_BASE_URL', 'https://cdn.test');
    expect(await getAlbum('../secrets')).toBeNull();
    const notFound = vi.fn(async () => ({ ok: false, status: 404 }));
    expect(await getAlbum('missing', { fetchImpl: notFound })).toBeNull();

    const failing = vi.fn(async () => ({ ok: false, status: 500 }));
    await expect(getAlbum('boom', { fetchImpl: failing })).rejects.toThrow(/HTTP 500/);
    await expect(getAlbum('boom', { fetchImpl: failing })).rejects.toThrow(/HTTP 500/);
    expect(failing).toHaveBeenCalledTimes(2); // failed promise not cached

    const hang = (url, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
    await expect(getAlbum('slow', { fetchImpl: hang, timeoutMs: 20 })).rejects.toThrow(/Timed out/);
  });
});
