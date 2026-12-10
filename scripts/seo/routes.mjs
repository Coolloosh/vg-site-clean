// Route list + per-route head metadata for the build-time head prerender.
// Pure: every input is passed in (see buildRoutes), so tests can use fixtures.
//
// Route = { path, canonicalPath, title, description, image: {url,width,height,alt},
//           ogType, twitterCard, jsonLd: object[], lastmod: 'YYYY-MM-DD'|null, sitemap: boolean }
// - path:          the URL this file answers (dist/<path>/index.html)
// - canonicalPath: the URL search engines should index (differs for aliases)
// - sitemap:       include in sitemap.xml (canonical, indexable routes only)
import { compact } from './html.mjs';

export const DEFAULT_OG_IMAGE = { path: '/og/vg-og-1200x630.jpg', width: 1200, height: 630, alt: 'Vanylla Godzylla performing live' };
export const DEFAULT_DESCRIPTION =
  'Vanylla Godzylla is a Delaware rock band. Stream the music, catch a live show, grab merch and join the fan list.';
// OWNER-VERIFY: genre wording (requested by the overhaul plan; not stated elsewhere in the repo).
// foundingLocation comes ONLY from src/data/bandFacts.js `hometown` (null today: the repo says
// "from University of Delaware" but never states a city). Set it there once the band confirms it.
export const BAND_GENRES = ['Alternative rock', 'Pop punk'];

// Path segments we can write as a directory and that Vercel/browsers request unencoded.
const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export const isSafeSegment = (s) => typeof s === 'string' && SAFE_SEGMENT.test(s) && s !== '.' && s !== '..';

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const OG_TARGET_WIDTH = 1280;

export function absoluteUrl(siteUrl, pathOrUrl) {
  if (!pathOrUrl) return null;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  // Encode characters like spaces/parentheses in public/ file names; keep / and existing %XX.
  const path = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${siteUrl}${encodeURI(decodeURI(path))}`;
}

/**
 * Pick a social-card image for a public/ path or remote URL.
 * - Remote URL: used as is (width/height when given).
 * - Path in siteImages.json: the largest WebP derivative ≤ 1280 px wide (OG accepts WebP).
 * - Anything else: null (caller falls back to the default OG card) — unknown size/format.
 */
export function resolveImage(src, { siteImages = {}, siteUrl, alt, width, height } = {}) {
  if (!src || typeof src !== 'string') return null;
  if (/^https?:\/\//i.test(src)) return { url: src, width: width || null, height: height || null, alt: alt || null };
  const path = src.startsWith('/') ? src : `/${src}`;
  const entry = siteImages[path];
  const webp = entry?.webp;
  if (!webp || !Object.keys(webp).length) return null;
  const widths = Object.keys(webp).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  const pick = [...widths].reverse().find((w) => w <= OG_TARGET_WIDTH) ?? widths[0];
  const h = entry.w && entry.h ? Math.round((entry.h * pick) / entry.w) : null;
  return { url: absoluteUrl(siteUrl, webp[pick]), width: pick, height: h, alt: alt || null };
}

function defaultImage(siteUrl, alt) {
  return { url: absoluteUrl(siteUrl, DEFAULT_OG_IMAGE.path), width: DEFAULT_OG_IMAGE.width, height: DEFAULT_OG_IMAGE.height, alt: alt || DEFAULT_OG_IMAGE.alt };
}

const fullTitle = (title, siteName) => (title ? `${title} | ${siteName}` : `${siteName} | Official Site`);
const clip = (text, max = 200) => {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : s;
};
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const today = (now) => now.toISOString().slice(0, 10);

/**
 * Build every route.
 * input = {
 *   siteUrl, siteName, socialUrls: string[], now: Date, siteImages: {},
 *   shows: { all: Show[], upcoming: Show[], past: Show[] },
 *   releases: { releases: SiteRelease[], tracks: SiteTrack[] },
 *   merchItems: [], shippingCents: number|null, covers: [],
 *   galleries: { photos: [{key, show}], videos: [{key, show}] },
 *   hometown: string|null (src/data/bandFacts.js),
 *   helpers: { formatShowDate(show, opts), showDayKey(show) },
 * }
 */
export function buildRoutes(input) {
  const { siteUrl, siteName, now = new Date(), siteImages = {}, helpers } = input;
  const img = (src, alt, extra) => resolveImage(src, { siteImages, siteUrl, alt, ...extra });
  const url = (p) => absoluteUrl(siteUrl, p);
  const band = { '@type': 'MusicGroup', '@id': `${siteUrl}/#band`, name: siteName, url: `${siteUrl}/` };
  const routes = [];
  const add = (r) => {
    const image = r.image || defaultImage(siteUrl);
    routes.push({
      canonicalPath: r.path,
      ogType: 'website',
      lastmod: null,
      sitemap: true,
      jsonLd: [],
      ...r,
      title: fullTitle(r.title, siteName),
      description: clip(r.description || DEFAULT_DESCRIPTION, 300),
      image,
      twitterCard: image.width && image.width < 600 ? 'summary' : 'summary_large_image',
    });
  };

  // ---- Band / home ---------------------------------------------------------------------------
  const musicGroup = compact({
    '@context': 'https://schema.org',
    ...band,
    genre: BAND_GENRES,
    image: url(DEFAULT_OG_IMAGE.path),
    logo: url('/logo.png'),
    foundingLocation: hometownPlace(input.hometown),
    sameAs: input.socialUrls,
  });

  const latest = (input.releases?.releases || []).find((r) => r.releaseDate) || null;
  const albums = (input.releases?.releases || []).filter((r) => r.type === 'album');
  const upcoming = input.shows?.upcoming || [];

  const staticPages = [
    { path: '/', title: null, description: DEFAULT_DESCRIPTION, jsonLd: [musicGroup], image: null },
    {
      path: '/band', title: 'Band',
      description: 'Meet Vanylla Godzylla, the rock band from the University of Delaware: the story, the members and how to book us.',
      image: img('/band.webp', 'Vanylla Godzylla'), jsonLd: [musicGroup],
    },
    {
      path: '/music', title: 'Music',
      description: albums.length
        ? `Stream Vanylla Godzylla originals, including the album ${albums[0].title}${latest && latest !== albums[0] ? ` and the latest release ${latest.title}` : ''}, plus lyrics, videos and live covers.`
        : 'Stream Vanylla Godzylla originals, plus lyrics, videos and live covers.',
      image: img('/music5.png', 'Vanylla Godzylla on stage'),
    },
    {
      path: '/shows', title: 'Shows',
      description: upcoming.length
        ? `Upcoming Vanylla Godzylla shows: ${plural(upcoming.length, 'date')} with venues and tickets.`
        : 'Upcoming Vanylla Godzylla shows, venues and tickets.',
      image: img('/shows4.webp', 'Vanylla Godzylla live'),
    },
    { path: '/past-shows', title: 'Past shows', description: 'Every past Vanylla Godzylla show, with photos, videos and setlists.', image: img('/pastshows.webp', 'Vanylla Godzylla live') },
    {
      path: '/merch', title: 'Merch',
      description: `Official Vanylla Godzylla tees, stickers and show posters.${input.shippingCents ? ` $${(input.shippingCents / 100).toFixed(input.shippingCents % 100 ? 2 : 0)} flat shipping in the US.` : ''}`,
      image: img('/merch6.webp', 'Vanylla Godzylla merch'),
    },
    { path: '/gallery/photos', title: 'Photos', description: 'Live photos from Vanylla Godzylla shows.', image: img('/photos3.webp', 'Vanylla Godzylla live photo') },
    { path: '/gallery/videos', title: 'Videos', description: 'Live videos from Vanylla Godzylla shows.' },
    { path: '/fanclub', title: 'Fan club', description: 'Join the Vanylla Godzylla fan list for show announcements and new releases.', image: img('/fanclub1.webp', 'Vanylla Godzylla fans') },
    { path: '/contact', title: 'Contact', description: 'Get in touch with Vanylla Godzylla.', image: img('/contact3.webp', 'Vanylla Godzylla') },
    { path: '/booking', title: 'Booking', description: 'Book Vanylla Godzylla for your venue, party or event.', image: img('/booking1.webp', 'Vanylla Godzylla live') },
    { path: '/privacy', title: 'Privacy policy', description: 'What Vanylla Godzylla collects on this site, why, who processes it, and how to get it deleted.' },
    { path: '/shipping-returns', title: 'Shipping & returns', description: 'Vanylla Godzylla merch ships to the US for a $5 flat rate. Delivery estimates, returns and how to reach us.' },
  ];
  for (const p of staticPages) add({ ...p, image: p.image || null });

  // ---- Music: tracks (song pages) and releases -----------------------------------------------
  const seenMusic = new Set();
  const releaseBySlug = new Map((input.releases?.releases || []).map((r) => [r.slug, r]));
  for (const t of input.releases?.tracks || []) {
    if (!isSafeSegment(t.slug) || seenMusic.has(t.slug)) continue;
    seenMusic.add(t.slug);
    const rel = releaseBySlug.get(t.releaseSlug);
    const isSingle = rel && rel.type === 'single' && rel.slug === t.slug;
    const year = t.releaseDate ? t.releaseDate.slice(0, 4) : null;
    const from = isSingle ? `${rel.type === 'single' ? 'Single' : 'Release'}${year ? ` (${year})` : ''}` : (t.releaseTitle ? `From ${t.releaseTitle}${year ? ` (${year})` : ''}` : null);
    const extras = [t.lyrics && 'lyrics', t.youtubeId && 'video'].filter(Boolean);
    const image = img(t.cover || t.artworkUrl, `${t.title} cover art`, t.cover && /^https?:/.test(t.cover) ? artworkSize(rel, t.cover) : undefined);
    const path = `/music/${t.slug}`;
    add({
      path,
      title: t.title,
      description: t.blurb || `${t.title} by Vanylla Godzylla.${from ? ` ${from}.` : ''} Listen${t.spotifyUrl ? ' on Spotify' : ''}${extras.length ? `, with ${extras.join(' and ')}` : ''}.`,
      image,
      ogType: 'music.song',
      lastmod: t.releaseDate && t.releaseDate <= today(now) ? t.releaseDate : null,
      jsonLd: [compact({
        '@context': 'https://schema.org',
        '@type': 'MusicRecording',
        name: t.title,
        url: url(path),
        byArtist: band,
        datePublished: t.releaseDate,
        image: image?.url,
        duration: t.durationMs ? isoDuration(t.durationMs) : null,
        inAlbum: rel && !isSingle ? { '@type': 'MusicAlbum', name: rel.title, url: url(`/music/${rel.slug}`) } : null,
        sameAs: t.spotifyUrl ? [stripQuery(t.spotifyUrl)] : null,
      })],
    });
  }
  for (const r of input.releases?.releases || []) {
    if (!isSafeSegment(r.slug) || seenMusic.has(r.slug)) continue; // a single's song page wins
    seenMusic.add(r.slug);
    const path = `/music/${r.slug}`;
    const image = img(r.cover || r.artworkUrl, `${r.title} cover art`, r.cover && /^https?:/.test(r.cover) ? artworkSize(r, r.cover) : undefined);
    const typeLabel = { album: 'Album', ep: 'EP', single: 'Single', compilation: 'Compilation' }[r.type] || 'Release';
    const year = r.releaseDate ? r.releaseDate.slice(0, 4) : null;
    add({
      path,
      title: r.title,
      description: r.blurb || `${r.title}: ${typeLabel.toLowerCase() === 'album' ? 'the album' : `the ${typeLabel.toLowerCase()}`} by Vanylla Godzylla${year ? ` (${year})` : ''}${r.tracks?.length > 1 ? `, ${plural(r.tracks.length, 'track')}` : ''}. Listen${r.spotifyUrl ? ' on Spotify' : ''}.`,
      image,
      ogType: 'music.album',
      lastmod: r.releaseDate && r.releaseDate <= today(now) ? r.releaseDate : null,
      jsonLd: [compact({
        '@context': 'https://schema.org',
        '@type': 'MusicAlbum',
        name: r.title,
        url: url(path),
        byArtist: band,
        datePublished: r.releaseDate,
        image: image?.url,
        albumReleaseType: { album: 'https://schema.org/AlbumRelease', ep: 'https://schema.org/EPRelease', single: 'https://schema.org/SingleRelease' }[r.type],
        numTracks: r.tracks?.length || r.totalTracks || null,
        track: (r.tracks || []).filter((t) => isSafeSegment(t.slug)).map((t, i) => ({
          '@type': 'MusicRecording', name: t.title, url: url(`/music/${t.slug}`), position: t.trackNumber ?? i + 1,
        })),
        sameAs: r.spotifyUrl ? [stripQuery(r.spotifyUrl)] : null,
      })],
    });
  }

  // ---- Covers --------------------------------------------------------------------------------
  for (const c of input.covers || []) {
    if (!isSafeSegment(c.id)) continue;
    const path = `/music/covers/${c.id}`;
    const hasVideo = typeof c.youtubeId === 'string' && YT_ID.test(c.youtubeId);
    const image = hasVideo ? { url: `https://i.ytimg.com/vi/${c.youtubeId}/hqdefault.jpg`, width: 480, height: 360, alt: `${c.title} live cover video` } : null;
    add({
      path,
      title: `${c.title} (live cover)`,
      description: `Vanylla Godzylla's live cover of ${c.title}${c.originalArtist ? `, originally by ${c.originalArtist}` : ''}.${hasVideo ? ' Watch the video.' : ''}`,
      image,
      ogType: hasVideo ? 'video.other' : 'website',
      sitemap: hasVideo, // pages without a video are thin; keep them out of the sitemap
      jsonLd: [compact({
        '@context': 'https://schema.org',
        '@type': 'MusicRecording',
        name: c.title,
        url: url(path),
        byArtist: band,
        image: image?.url,
        recordingOf: c.originalArtist ? { '@type': 'MusicComposition', name: c.title } : null,
      })],
    });
  }

  // ---- Merch ---------------------------------------------------------------------------------
  for (const item of input.merchItems || []) {
    if (!isSafeSegment(item.id)) continue;
    const path = `/merch/${item.id}`;
    // Product photos not in siteImages.json are still the best card for the product page.
    const image = img(item.image, item.name) || (item.image ? { url: absoluteUrl(siteUrl, item.image), width: null, height: null, alt: item.name } : null);
    const price = Number.isFinite(item.price) ? (item.price / 100).toFixed(2) : null;
    const soldOut = item.soldOut === true || item.inStock === false;
    add({
      path,
      title: item.name,
      description: `${item.description || item.name}${price ? ` $${price}.` : ''}${item.sizes?.length ? ` Sizes ${item.sizes[0]}–${item.sizes[item.sizes.length - 1]}.` : ''}`,
      image,
      ogType: 'product',
      jsonLd: [compact({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: item.name,
        description: item.description,
        image: image?.url,
        sku: item.id,
        brand: { '@type': 'Brand', name: siteName },
        url: url(path),
        offers: price ? {
          '@type': 'Offer',
          url: url(path),
          price,
          priceCurrency: 'USD',
          availability: soldOut ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
          itemCondition: 'https://schema.org/NewCondition',
        } : null,
      })],
    });
  }

  // ---- Shows ---------------------------------------------------------------------------------
  const upcomingSet = new Set((input.shows?.upcoming || []).map((s) => s.slug));
  for (const show of input.shows?.all || []) {
    if (!isSafeSegment(show.slug)) continue;
    const day = helpers.showDayKey(show);
    const dateText = day ? helpers.formatShowDate(show, { weekday: 'short', month: 'short', year: true }) : '';
    const place = [show.city, show.region].filter(Boolean).join(', ');
    const venue = show.venue || show.title || 'Live show';
    const isUpcoming = upcomingSet.has(show.slug);
    const poster = show.posterUrl || show.poster;
    const image = img(poster, `${venue} show poster`) || img(show.hero, `Vanylla Godzylla at ${venue}`);
    const facts = [];
    if (!isUpcoming) {
      if (show.legacyGallery || show.album) facts.push('photos');
      if (show.videos?.length) facts.push(show.videos.length > 1 ? 'videos' : 'video');
      if (show.setlist?.length) facts.push('setlist');
    }
    const lead = `Vanylla Godzylla ${isUpcoming ? 'plays' : 'live at'} ${venue}${place ? ` in ${place}` : ''}${dateText ? ` on ${dateText}` : ''}.`;
    const tail = isUpcoming
      ? [show.soldOut && 'Sold out.', show.free && 'Free show.', show.age21 && '21+.', show.ticketUrl && !show.soldOut && 'Get tickets.'].filter(Boolean).join(' ')
      : (facts.length ? `${capitalize(joinList(facts))} from the show.` : '');
    const titleDate = day ? helpers.formatShowDate(show, { weekday: false, month: 'short', year: true }) : '';
    const canonicalPath = `/shows/${show.slug}`;
    const event = day ? compact({
      '@context': 'https://schema.org',
      '@type': 'MusicEvent',
      name: `Vanylla Godzylla at ${venue}`,
      startDate: show.allDay || /^\d{4}-\d{2}-\d{2}$/.test(String(show.date)) ? day : show.date,
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: {
        '@type': 'Place',
        name: venue,
        address: {
          '@type': 'PostalAddress',
          streetAddress: show.private ? null : extractStreet(show.address),
          addressLocality: show.city,
          addressRegion: show.region,
        },
      },
      image: image?.url,
      url: url(canonicalPath),
      performer: band,
      isAccessibleForFree: show.free ? true : null,
      offers: show.ticketUrl ? {
        '@type': 'Offer',
        url: show.ticketUrl,
        availability: show.soldOut ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
        ...(show.free ? { price: '0', priceCurrency: 'USD' } : {}),
      } : null,
    }) : null;
    const base = {
      title: `${venue}${titleDate ? ` — ${titleDate}` : ''}`,
      description: `${lead}${tail ? ` ${tail}` : ''}`,
      image,
      jsonLd: event ? [event] : [],
    };
    add({ ...base, path: canonicalPath, lastmod: day && day <= today(now) ? day : null });
    for (const alias of show.aliases || []) {
      if (!isSafeSegment(alias) || alias === show.slug) continue;
      add({ ...base, path: `/shows/${alias}`, canonicalPath, sitemap: false });
    }
  }

  // ---- Gallery detail pages (slug = videoData key, as the gallery index links them) -----------
  for (const { key, show } of input.galleries?.photos || []) {
    if (!isSafeSegment(key)) continue;
    const venue = show.venue || show.title;
    const dateText = helpers.showDayKey(show) ? helpers.formatShowDate(show, { weekday: false, month: 'short', year: true }) : '';
    add({
      path: `/gallery/photos/${key}`,
      title: `Photos: ${venue}${dateText ? ` — ${dateText}` : ''}`,
      description: `${show.legacyGallery?.count ? `${plural(show.legacyGallery.count, 'photo')}` : 'Photos'} of Vanylla Godzylla live at ${venue}${show.city ? ` in ${[show.city, show.region].filter(Boolean).join(', ')}` : ''}${dateText ? `, ${dateText}` : ''}.`,
      image: img(show.hero, `Vanylla Godzylla at ${venue}`) || img(show.posterUrl || show.poster, `${venue} show poster`),
    });
  }
  for (const { key, show } of input.galleries?.videos || []) {
    if (!isSafeSegment(key)) continue;
    const venue = show.venue || show.title;
    const dateText = helpers.showDayKey(show) ? helpers.formatShowDate(show, { weekday: false, month: 'short', year: true }) : '';
    const firstVideo = (show.videos || []).find((v) => YT_ID.test(v));
    add({
      path: `/gallery/videos/${key}`,
      title: `Videos: ${venue}${dateText ? ` — ${dateText}` : ''}`,
      description: `${plural(show.videos.length, 'video')} of Vanylla Godzylla live at ${venue}${show.city ? ` in ${[show.city, show.region].filter(Boolean).join(', ')}` : ''}${dateText ? `, ${dateText}` : ''}.`,
      image: img(show.posterUrl || show.poster, `${venue} show poster`) || img(show.hero, `Vanylla Godzylla at ${venue}`)
        || (firstVideo ? { url: `https://i.ytimg.com/vi/${firstVideo}/hqdefault.jpg`, width: 480, height: 360, alt: `Vanylla Godzylla at ${venue}` } : null),
    });
  }

  // Later duplicates of a path lose (a static page beats a data route with the same path).
  const seen = new Set();
  return routes.filter((r) => (seen.has(r.path) ? false : seen.add(r.path)));
}

/** "Newark, DE" → Place; null/empty → null (omitted). */
function hometownPlace(hometown) {
  if (!hometown || typeof hometown !== 'string') return null;
  const parts = hometown.split(',').map((p) => p.trim()).filter(Boolean);
  return {
    '@type': 'Place',
    name: hometown.trim(),
    address: { '@type': 'PostalAddress', addressLocality: parts[0], addressRegion: parts.length > 1 ? parts[parts.length - 1] : null },
  };
}

function artworkSize(release, coverUrl) {
  const a = (release?.artwork || []).find((x) => x.url === coverUrl);
  return a ? { width: a.width, height: a.height } : undefined;
}

function stripQuery(u) {
  return String(u).split('?')[0];
}

function isoDuration(ms) {
  const total = Math.round(ms / 1000);
  return `PT${Math.floor(total / 60)}M${total % 60}S`;
}

function extractStreet(address) {
  if (!address) return null;
  const first = String(address).split(',')[0].trim();
  return /\d/.test(first) ? first : null;
}

function joinList(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function capitalize(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}
