// Loads the site's content modules for the head prerender.
// src/ modules are Vite-flavoured ESM (extension-less imports, JSON imports) in a package without
// "type": "module", so they're loaded through Vite's SSR module loader (no bundling, ~0.3 s).
//
// Optional live data: when GOOGLE_CALENDAR_ID + GOOGLE_API_KEY (or GOOGLE_CALENDAR_API_KEY) and/or
// SPOTIFY_CLIENT_ID + SPOTIFY_CLIENT_SECRET are set at build time, the same serverless handlers the
// site uses (api/shows.js, api/releases.js) are called in-process and merged exactly like the
// client does. Any failure (missing env, network, timeout) logs and falls back to static data.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'vite';

const LIVE_TIMEOUT_MS = 15_000;

/** Call a Vercel-style (req, res) handler in-process and resolve with its JSON body. */
export function callHandler(handler, { timeoutMs = LIVE_TIMEOUT_MS } = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out after ${timeoutMs} ms`)), timeoutMs);
    let statusCode = 200;
    const res = {
      setHeader() { return res; },
      status(code) { statusCode = code; return res; },
      json(body) { clearTimeout(timer); resolve({ statusCode, body }); return res; },
      end() { clearTimeout(timer); resolve({ statusCode, body: null }); return res; },
      send(body) { clearTimeout(timer); resolve({ statusCode, body }); return res; },
    };
    Promise.resolve()
      .then(() => handler({ method: 'GET', query: {}, headers: {}, url: '/' }, res))
      .catch((err) => { clearTimeout(timer); reject(err); });
  });
}

async function liveShows(server, log) {
  const calendarId = process.env.GOOGLE_CALENDAR_ID;
  const apiKey = process.env.GOOGLE_API_KEY || process.env.GOOGLE_CALENDAR_API_KEY;
  if (!calendarId || !apiKey) return null;
  try {
    const mod = await server.ssrLoadModule('/api/shows.js');
    const { body } = await callHandler(mod.default);
    if (body?.source !== 'calendar') throw new Error('api/shows returned static fallback');
    log(`live shows: ${body.shows?.length ?? 0} calendar events`);
    return body;
  } catch (err) {
    log(`live shows unavailable (${err.message}); using the static archive`);
    return null;
  }
}

async function liveReleases(server, log) {
  if (!process.env.SPOTIFY_CLIENT_ID || !process.env.SPOTIFY_CLIENT_SECRET) return null;
  try {
    const mod = await server.ssrLoadModule('/api/releases.js');
    const { body } = await callHandler(mod.default);
    if (body?.source !== 'spotify') throw new Error('api/releases returned static fallback');
    log(`live releases: ${body.releases?.length ?? 0} from Spotify`);
    return body;
  } catch (err) {
    log(`live releases unavailable (${err.message}); using static releases`);
    return null;
  }
}

/**
 * Returns the buildRoutes() input (minus `now` overrides) plus `source` flags.
 * root: repo root. live: set false to skip live data even when env vars exist.
 */
export async function loadSiteData({ root, now = new Date(), live = true, log = () => {} }) {
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    const [showsModel, legacy, releasesModel, merch, music, social] = await Promise.all([
      server.ssrLoadModule('/src/data/showsModel.js'),
      server.ssrLoadModule('/src/data/legacyShows.js'),
      server.ssrLoadModule('/src/data/releasesModel.js'),
      server.ssrLoadModule('/src/merchData.js'),
      server.ssrLoadModule('/src/musicData.js'),
      server.ssrLoadModule('/src/config/social.js'),
    ]);
    const videoData = await server.ssrLoadModule('/src/videoData.js');

    const [showsPayload, releasesPayload] = live
      ? await Promise.all([liveShows(server, log), liveReleases(server, log)])
      : [null, null];

    // Shows: same merge as src/data/useShows.js (calendar wins facts, legacy keeps old slugs).
    const calendar = showsPayload ? showsModel.showsFromApiPayload(showsPayload) : [];
    const all = calendar.length ? showsModel.mergeShows(calendar, legacy.legacyShows) : legacy.getStaticShows(now).all;
    const { upcoming, past } = showsModel.splitShows(all, now, showsModel.DEFAULT_TIMEZONE);

    // Releases: same as src/data/useReleases.js.
    const apiReleases = releasesPayload ? releasesModel.releasesFromApiPayload(releasesPayload) : [];
    const releases = apiReleases.length
      ? releasesModel.buildReleasesView(apiReleases, 'spotify')
      : releasesModel.getStaticReleases();

    // Gallery detail pages: the gallery index pages link /gallery/{photos,videos}/<videoData key>
    // for entries that have a date (+ photos / videos). Map each key to its normalized show.
    const byKey = new Map(legacy.legacyShows.filter((s) => s.legacyKey).map((s) => [s.legacyKey, s]));
    const galleries = { photos: [], videos: [] };
    for (const [key, raw] of Object.entries(videoData.showData || {})) {
      const show = byKey.get(key);
      if (!show || !raw?.date) continue;
      if (Array.isArray(raw.photos) && raw.photos.some((p) => typeof p === 'string' && p.trim())) galleries.photos.push({ key, show });
      if (Array.isArray(raw.videos) && raw.videos.length) galleries.videos.push({ key, show });
    }

    // Optional: band hometown (feeds MusicGroup.foundingLocation only when the owner fills it in).
    let hometown = null;
    try {
      hometown = (await server.ssrLoadModule('/src/data/bandFacts.js')).hometown || null;
    } catch {
      hometown = null;
    }

    const siteImages = JSON.parse(await readFile(path.join(root, 'src/media/siteImages.json'), 'utf8'));

    return {
      siteUrl: social.SITE_URL,
      siteName: social.SITE_NAME,
      socialUrls: social.SOCIAL_LINKS.map((s) => s.url),
      now,
      siteImages,
      shows: { all, upcoming, past },
      releases: { releases: releases.releases, tracks: releases.tracks },
      merchItems: merch.merchItems,
      shippingCents: merch.SHIPPING_FLAT_CENTS ?? null,
      covers: music.coverReleases,
      galleries,
      hometown,
      helpers: { formatShowDate: showsModel.formatShowDate, showDayKey: showsModel.showDayKey },
      source: { shows: calendar.length ? 'calendar+legacy' : 'legacy', releases: apiReleases.length ? 'spotify+static' : 'static' },
    };
  } finally {
    await server.close();
  }
}
