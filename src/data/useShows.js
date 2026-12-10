// useShows(): shows from Google Calendar (GET /api/shows) merged with the legacy archive.
//
//   const { upcoming, past, all, bySlug, loading, error, source } = useShows();
//
// - Renders the legacy archive immediately (no empty flash), then merges calendar data.
// - 8 s timeout, 5 min sessionStorage cache, one shared request per page load.
// - Never throws. If the API fails or isn't configured, you get the legacy archive only.
// - "upcoming" includes today's shows until the end of the day (America/New_York).
import { useEffect, useMemo, useState } from 'react';
import { fetchJsonCached, readCache } from './fetchCached.js';
import { legacyShows, getStaticShows } from './legacyShows.js';
import { mergeShows, splitShows, makeSlugLookup, showsFromApiPayload, DEFAULT_TIMEZONE } from './showsModel.js';

export { getStaticShows };
export { formatShowDate, formatShowTime, formatShowPlace } from './showsModel.js';

export const SHOWS_API_URL = '/api/shows';
const CACHE_KEY = 'vg:shows:v1';
const isPayload = (d) => d && typeof d === 'object' && Array.isArray(d.shows);

function initialState() {
  const cached = readCache(CACHE_KEY);
  if (isPayload(cached)) {
    return { calendar: showsFromApiPayload(cached), source: cached.source || 'calendar', loading: false, error: null, settled: true };
  }
  return { calendar: [], source: 'legacy', loading: true, error: null, settled: false };
}

/** Combine calendar shows with the legacy archive (pure; exported for tests and scripts). */
export function buildShowsView(calendarShows, now = new Date(), legacy = legacyShows) {
  const all = mergeShows(calendarShows, legacy);
  const { upcoming, past } = splitShows(all, now, DEFAULT_TIMEZONE);
  return { all, upcoming, past, bySlug: makeSlugLookup(all) };
}

export function useShows() {
  const [state, setState] = useState(initialState);

  useEffect(() => {
    if (state.settled) return undefined;
    let active = true;
    fetchJsonCached(SHOWS_API_URL, { cacheKey: CACHE_KEY, validate: isPayload }).then((result) => {
      if (!active) return;
      if (result.ok) {
        setState({ calendar: showsFromApiPayload(result.data), source: result.data.source || 'calendar', loading: false, error: null, settled: true });
      } else {
        setState({ calendar: [], source: 'legacy', loading: false, error: result.error || 'Could not load shows', settled: true });
      }
    });
    return () => { active = false; };
  }, [state.settled]);

  const view = useMemo(() => {
    try {
      return buildShowsView(state.calendar, new Date());
    } catch {
      const { all, upcoming, past, bySlug } = getStaticShows();
      return { all, upcoming, past, bySlug };
    }
  }, [state.calendar]);

  return useMemo(() => ({
    ...view,
    loading: state.loading,
    error: state.error,
    source: state.source,
  }), [view, state.loading, state.error, state.source]);
}

export default useShows;
