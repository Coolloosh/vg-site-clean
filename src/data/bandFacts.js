// Band facts shown on /band (timeline, members). ONLY facts the repo can prove go here.
// Releases and show history are NOT listed by hand: the Band page reads them live from
// useReleases() (Spotify / src/musicData.js) and useShows() (Google Calendar / legacy archive),
// so new singles and shows appear on the timeline automatically.
//
// To add a milestone: copy a template below, fill it in, remove the leading `//`.
// Dates are YYYY-MM-DD (or YYYY-MM, or YYYY). Keep it to things you'd say to a booker.

/** Hand-written milestones (verified). Release/show milestones are added automatically. */
export const milestones = [
  // OWNER-VERIFY: the band's start. The old placeholder timeline said 2021 at El Diablo — unconfirmed.
  // { date: '2021', title: 'The beast is born', desc: 'First rehearsal at El Diablo on Main Street, Newark.' },
  // OWNER-VERIFY: notable shows, battle-of-the-bands results, press, radio play, festivals.
  // { date: 'YYYY-MM-DD', title: '…', desc: '…', link: '/shows/<slug>' },
];

/**
 * Band members. Empty = the Band page renders no members section.
 * OWNER-VERIFY: names and roles were not found anywhere in the repo.
 */
export const members = [
  // { name: 'First Last', role: 'Vocals' },
];

// OWNER-VERIFY: hometown. Most past shows are in Newark, DE and the band copy says
// "University of Delaware", but the site never states a hometown outright.
export const hometown = null; // e.g. 'Newark, DE'

// ---------------------------------------------------------------------------------------------
// Release display helpers (shared by the home, music and band pages).

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2024-12-12" → "Dec 12, 2024" (no Date parsing, so no timezone shift). "2024" → "2024". */
export function formatReleaseDate(ymd) {
  const m = String(ymd || '').match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
  if (!m) return '';
  const [, y, mo, d] = m;
  if (!mo) return y;
  if (!d) return `${MONTHS[Number(mo) - 1]} ${y}`;
  return `${MONTHS[Number(mo) - 1]} ${Number(d)}, ${y}`;
}

/** Days since a YYYY-MM-DD release date (UTC calendar days). */
export function daysSince(ymd, now = new Date()) {
  const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return Infinity;
  const then = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.floor((today - then) / 86400000);
}

/** We only call a release "new" for ~4 months; after that it's the "latest release". */
export const NEW_RELEASE_DAYS = 120;
export const isNewRelease = (ymd, now = new Date()) => {
  const d = daysSince(ymd, now);
  return d >= 0 && d <= NEW_RELEASE_DAYS;
};

export const RELEASE_TYPE_LABEL = { album: 'Album', single: 'Single', ep: 'EP', compilation: 'Compilation' };

/** Valid YouTube video id (exactly 11 chars). Anything else renders no player. */
export const isYouTubeId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id);

/** Remote (Spotify CDN) artwork vs a local /public image that ResponsiveImage can optimize. */
export const isRemoteUrl = (src) => /^https?:\/\//i.test(String(src || ''));
