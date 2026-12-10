// api/releases.js — the band's albums/singles from the Spotify Web API
// (client-credentials flow). Contract: audit/09 §1.
// GET → 200 {releases, source: "spotify"|"static", generatedAt}.
// Missing config or any upstream error → {releases: [], source: "static"}; the
// client falls back to bundled musicData.js.
//
// API notes (checked 2026-12): Get Several Albums (GET /v1/albums?ids=) was
// removed in the Feb-2026 platform update, and Get Artist's Albums now caps
// `limit` at 10, so this pages in 10s and fetches album details one by one.
import { fetchWithTimeout } from './_lib/http.js';
import { dedupeReleases, normalizeAlbum } from './_lib/spotify.js';

const DEFAULT_ARTIST_ID = '12x1KFm8qY060D9wyrjyqo';
const API = 'https://api.spotify.com/v1';
const PAGE_LIMIT = 10;
const MAX_PAGES = 10;
const MAX_DETAIL_FETCHES = 40;
const DETAIL_CONCURRENCY = 4;

const CACHE_OK = 's-maxage=3600, stale-while-revalidate=86400';
const CACHE_FALLBACK = 's-maxage=60, stale-while-revalidate=600';

let tokenCache = { token: null, expiresAt: 0 }; // module scope: reused while the instance is warm

async function getAccessToken(clientId, clientSecret) {
  if (tokenCache.token && Date.now() < tokenCache.expiresAt - 60_000) return tokenCache.token;
  const response = await fetchWithTimeout('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'client_credentials' }),
  });
  if (!response.ok) throw new Error(`Spotify token HTTP ${response.status}`);
  const data = await response.json();
  if (!data.access_token) throw new Error('Spotify token response had no access_token');
  tokenCache = { token: data.access_token, expiresAt: Date.now() + (data.expires_in || 3600) * 1000 };
  return tokenCache.token;
}

async function spotifyGet(url, token) {
  const response = await fetchWithTimeout(url, { headers: { Authorization: `Bearer ${token}` } });
  if (response.status === 401) tokenCache = { token: null, expiresAt: 0 };
  if (!response.ok) throw new Error(`Spotify HTTP ${response.status} for ${new URL(url).pathname}`);
  return response.json();
}

async function fetchArtistAlbums(artistId, token) {
  const albums = [];
  let url = `${API}/artists/${encodeURIComponent(artistId)}/albums?${new URLSearchParams({
    include_groups: 'album,single',
    market: 'US',
    limit: String(PAGE_LIMIT),
  })}`;
  for (let page = 0; url && page < MAX_PAGES; page += 1) {
    const data = await spotifyGet(url, token);
    albums.push(...(data.items || []));
    url = data.next || null;
  }
  return albums;
}

/** Full album objects (with tracks). Failures keep the simplified object. */
async function withDetails(releases, simplifiedById, token) {
  const queue = releases.slice(0, MAX_DETAIL_FETCHES);
  const detailed = new Map();
  async function worker() {
    while (queue.length) {
      const release = queue.shift();
      try {
        const album = await spotifyGet(`${API}/albums/${encodeURIComponent(release.id)}?market=US`, token);
        detailed.set(release.id, album);
      } catch (err) {
        console.warn(`api/releases: album details failed for ${release.id}: ${err.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: DETAIL_CONCURRENCY }, worker));
  return releases.map((release) => {
    const album = detailed.get(release.id);
    if (!album) return release;
    const full = normalizeAlbum({ ...simplifiedById.get(release.id), ...album });
    return { ...full, slug: release.slug }; // keep the de-duplicated slug
  });
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  const artistId = process.env.SPOTIFY_ARTIST_ID || DEFAULT_ARTIST_ID;

  const fallback = (reason) => {
    console.error(`api/releases: falling back to static data — ${reason}`);
    res.setHeader('Cache-Control', CACHE_FALLBACK);
    return res.status(200).json({ releases: [], source: 'static', generatedAt: new Date().toISOString() });
  };

  if (!clientId || !clientSecret) {
    return fallback('SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET are not set');
  }

  try {
    const token = await getAccessToken(clientId, clientSecret);
    const albums = await fetchArtistAlbums(artistId, token);
    if (albums.length === 0) return fallback(`artist ${artistId} has no albums/singles (wrong SPOTIFY_ARTIST_ID?)`);
    const simplifiedById = new Map(albums.map((a) => [a.id, a]));
    const releases = dedupeReleases(albums.map(normalizeAlbum));
    const detailed = await withDetails(releases, simplifiedById, token);
    res.setHeader('Cache-Control', CACHE_OK);
    return res.status(200).json({ releases: detailed, source: 'spotify', generatedAt: new Date().toISOString() });
  } catch (err) {
    return fallback(err?.message || String(err));
  }
}
