// useReleases(): releases from Spotify (GET /api/releases) merged with the static catalog
// (src/musicData.js + src/data/staticReleases.js) and extras (src/data/releaseExtras.js).
//
//   const { releases, tracks, latest, bySlug, loading, error, source } = useReleases();
//
// - releases: SiteRelease[] newest first (album + singles); latest = releases[0]
// - tracks:   SiteTrack[] — one per song page (/music/:releaseId), legacy ids preserved
// - bySlug(slug): the SiteTrack for a song page, else the SiteRelease (kind: "release"), else null
// - Renders static data immediately, then merges Spotify data. 8 s timeout, 5 min cache. Never throws.
import { useEffect, useMemo, useState } from 'react';
import { fetchJsonCached, readCache } from './fetchCached.js';
import { buildReleasesView, getStaticReleases, releasesFromApiPayload } from './releasesModel.js';

export { getStaticReleases };

export const RELEASES_API_URL = '/api/releases';
const CACHE_KEY = 'vg:releases:v1';
const isPayload = (d) => d && typeof d === 'object' && Array.isArray(d.releases);

function initialState() {
  const cached = readCache(CACHE_KEY);
  if (isPayload(cached)) {
    return { api: releasesFromApiPayload(cached), source: cached.source || 'spotify', loading: false, error: null, settled: true };
  }
  return { api: [], source: 'static', loading: true, error: null, settled: false };
}

export function useReleases() {
  const [state, setState] = useState(initialState);

  useEffect(() => {
    if (state.settled) return undefined;
    let active = true;
    fetchJsonCached(RELEASES_API_URL, { cacheKey: CACHE_KEY, validate: isPayload }).then((result) => {
      if (!active) return;
      if (result.ok) {
        setState({ api: releasesFromApiPayload(result.data), source: result.data.source || 'spotify', loading: false, error: null, settled: true });
      } else {
        setState({ api: [], source: 'static', loading: false, error: result.error || 'Could not load releases', settled: true });
      }
    });
    return () => { active = false; };
  }, [state.settled]);

  const view = useMemo(() => {
    try {
      return buildReleasesView(state.api, state.source);
    } catch {
      return getStaticReleases();
    }
  }, [state.api, state.source]);

  return useMemo(() => ({
    ...view,
    loading: state.loading,
    error: state.error,
    source: view.source,
  }), [view, state.loading, state.error]);
}

export default useReleases;
