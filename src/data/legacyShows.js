// Legacy show archive (2025 shows), derived from the old data modules so nothing is duplicated:
//   - src/videoData.js  → show pages (galleries, videos, setlists, posters)
//   - src/Showsdata.js  → the old "upcoming" list (ticket notes, notes)
// Normalized to the §1 Show shape with source "legacy" + legacy fields
// (legacyGallery {folder,count}, hero, heroImages, poster, pageTitle, ticketNote, aliases).
//
// New shows are NOT added here: they come from Google Calendar (docs/content-guide.md).
import { showData } from '../videoData.js';
import { upcomingShows as legacyUpcoming } from '../Showsdata.js';
import {
  normalizeLegacyShow, dedupeShows, splitShows, makeSlugLookup, DEFAULT_TIMEZONE,
} from './showsModel.js';

// videoData key → URL slug, where the route differs from the data key (App.jsx /shows/<slug>).
export const LEGACY_ROUTE_SLUGS = {
  'deer-park-3-7': 'dp-3-7',
};

function buildLegacyShows() {
  const archive = Object.entries(showData).map(([key, raw]) => {
    const slug = LEGACY_ROUTE_SLUGS[key] || key;
    const show = normalizeLegacyShow(raw, { key, slug, kind: 'archive', timezone: DEFAULT_TIMEZONE });
    // The data key stays reachable too (e.g. /gallery/videos/<key>).
    if (slug !== key) show.aliases = [...show.aliases, key];
    return show;
  });
  const upcoming = legacyUpcoming.map((raw) =>
    normalizeLegacyShow(raw, { slug: raw.slug, kind: 'upcoming', timezone: DEFAULT_TIMEZONE }));
  // Archive entries first, so their slug (the existing /shows/<slug> page) stays canonical and the
  // old "upcoming" slug (e.g. Swim-House-5-10) becomes an alias of the same show.
  return dedupeShows([...archive, ...upcoming]).map((s) => ({ ...s, source: 'legacy' }));
}

export const legacyShows = Object.freeze(buildLegacyShows());

/**
 * Non-hook access for build-time scripts (prerender, sitemap, validation).
 * Static data only (no calendar). `now` is injectable for tests.
 */
export function getStaticShows(now = new Date()) {
  const all = legacyShows.slice();
  const { upcoming, past } = splitShows(all, now, DEFAULT_TIMEZONE);
  return { all, upcoming, past, bySlug: makeSlugLookup(all), source: 'legacy' };
}
