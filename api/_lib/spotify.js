// Pure Spotify Web API → Release normalization for api/releases.js.
// Contract: audit/09 §1 (Release).

export function slugify(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

/** Release date with year/month precision padded to YYYY-MM-DD. */
export function normalizeReleaseDate(date, precision) {
  const value = String(date || '');
  if (precision === 'year' || /^\d{4}$/.test(value)) return `${value.slice(0, 4)}-01-01`;
  if (precision === 'month' || /^\d{4}-\d{2}$/.test(value)) return `${value.slice(0, 7)}-01`;
  return value.slice(0, 10);
}

/** Spotify album_type is album|single|compilation; singles of 4+ tracks (or titled "EP") are EPs. */
export function releaseType(album) {
  const type = String(album?.album_type || '').toLowerCase();
  if (type === 'compilation') return 'compilation';
  if (type === 'album') return 'album';
  const name = String(album?.name || '');
  if (/(^|[\s(\-–])ep\)?$/i.test(name.trim()) || (album?.total_tracks || 0) >= 4) return 'ep';
  return 'single';
}

/** Title key for de-duplication: case/punctuation-insensitive, ignores "- Single"/"(Explicit)" style suffixes. */
export function titleKey(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/\s*[-–]\s*(single|ep)\s*$/i, '')
    .replace(/\s*[([](explicit|clean|radio edit|remastered( \d{4})?)[)\]]\s*$/i, '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeTracks(album) {
  const items = album?.tracks?.items;
  if (!Array.isArray(items)) return undefined;
  return items.map((t) => ({
    title: t.name,
    durationMs: t.duration_ms,
    spotifyUrl: t.external_urls?.spotify || null,
  }));
}

/** Spotify (simplified or full) album object → Release. */
export function normalizeAlbum(album) {
  const tracks = normalizeTracks(album);
  return {
    id: album.id,
    slug: slugify(album.name),
    title: album.name,
    type: releaseType(album),
    releaseDate: normalizeReleaseDate(album.release_date, album.release_date_precision),
    artwork: (album.images || []).map(({ url, width, height }) => ({ url, width, height })),
    spotifyUrl: album.external_urls?.spotify || `https://open.spotify.com/album/${album.id}`,
    totalTracks: album.total_tracks ?? tracks?.length ?? 0,
    ...(tracks && { tracks }),
    source: 'spotify',
  };
}

/**
 * Spotify often lists the same release twice (clean/explicit, regional or
 * re-delivered copies). Keep one per (title, album-vs-single group): the
 * earliest release date, then the one with the most tracks.
 * Returns releases sorted newest first with unique slugs.
 */
export function dedupeReleases(releases) {
  const best = new Map();
  for (const release of releases) {
    const group = release.type === 'album' || release.type === 'compilation' ? 'album' : 'single';
    const key = `${titleKey(release.title)}|${group}`;
    const current = best.get(key);
    if (!current) {
      best.set(key, release);
      continue;
    }
    const earlier = release.releaseDate < current.releaseDate;
    const sameDateMoreTracks = release.releaseDate === current.releaseDate
      && (release.totalTracks || 0) > (current.totalTracks || 0);
    if (earlier || sameDateMoreTracks) best.set(key, release);
  }

  const result = [...best.values()].sort((a, b) => {
    if (a.releaseDate !== b.releaseDate) return a.releaseDate < b.releaseDate ? 1 : -1;
    return a.title.localeCompare(b.title);
  });

  // A single and an album can share a title (title track); keep slugs unique.
  // Albums keep the bare slug; others get a type suffix.
  const taken = new Set(result.filter((r) => r.type === 'album').map((r) => r.slug));
  for (const release of result) {
    if (release.type === 'album') continue;
    if (taken.has(release.slug)) release.slug = `${release.slug}-${release.type}`;
    let n = 2;
    const base = release.slug;
    while (taken.has(release.slug)) release.slug = `${base}-${n++}`;
    taken.add(release.slug);
  }
  return result;
}
