import { useEffect, useState } from 'react';
import { getAlbum, getAlbumIndex, getAudioManifest, isMediaConfigured, peekSnapshot } from './api.js';

/**
 * Generic loader hook. Returns { data, loading, error }.
 * data === null with loading === false means "not configured / not found" → render the legacy fallback.
 */
function useMedia(loader, key, initial) {
  const configured = isMediaConfigured();
  const [result, setResult] = useState(() => ({ key, data: initial ?? null, error: null, done: false }));
  useEffect(() => {
    if (!configured) return undefined;
    let alive = true;
    loader()
      .then((data) => alive && setResult({ key, data: data ?? null, error: null, done: true }))
      .catch((error) => alive && setResult({ key, data: null, error, done: true }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, configured]);
  if (!configured) return { data: null, loading: false, error: null };
  if (result.key !== key) return { data: initial ?? null, loading: true, error: null };
  return { data: result.data, loading: !result.done, error: result.error };
}

/** Album manifest by slug (see audit/09 §1). */
export function useAlbum(slug) {
  return useMedia(() => getAlbum(slug), `album:${slug ?? ''}`, isMediaConfigured() && slug ? peekSnapshot()?.albums?.[slug] : null);
}

/** Album index: { version, generatedAt, albums: [{slug,title,date,cover,count,credit}] }. */
export function useAlbumIndex() {
  return useMedia(() => getAlbumIndex(), 'index', isMediaConfigured() ? peekSnapshot()?.index : null);
}

/** Published audio tracks (Publish/Audio). */
export function useAudioManifest() {
  return useMedia(() => getAudioManifest(), 'audio', isMediaConfigured() ? peekSnapshot()?.audio : null);
}

export default useAlbum;
