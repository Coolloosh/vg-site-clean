// Pure helpers + a hook shared by the show and gallery pages (Wave 2 · P2).
// No JSX here: components live in ShowMedia.jsx.
import { useAlbum } from '../media/useAlbum.js';
import { SOCIAL } from '../config/social.js';

/** Generic band photo used when a show has no hero photo or poster (mapped in siteImages.json). */
export const FALLBACK_HERO = '/band2.webp';

/** "VGPS3.png" → "/VGPS3.png"; absolute paths and URLs are returned unchanged. */
export function assetPath(p) {
  if (typeof p !== 'string' || !p.trim()) return null;
  const s = p.trim();
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(s)) return s;
  return `/${s.replace(/^\.\//, '')}`;
}

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
export const isYouTubeId = (id) => typeof id === 'string' && YT_ID_RE.test(id);

/** Valid, de-duplicated YouTube IDs of a show (invalid IDs would render a broken thumbnail). */
export function showVideos(show) {
  return [...new Set((show?.videos || []).filter(isYouTubeId))];
}

/** Poster image path, or null when the show has no real poster (posterMissing → null in the data layer). */
export function showPoster(show) {
  return assetPath(show?.posterUrl) || assetPath(show?.poster) || null;
}

/** Best live photo for a hero/card: hero → first hero image → poster → generic band photo. */
export function showHero(show) {
  return assetPath(show?.hero) || assetPath(show?.heroImages?.[0]) || showPoster(show) || FALLBACK_HERO;
}

/** Card art: the poster (brand look: flyers as card backgrounds), else the live photo. */
export function showCardImage(show) {
  return showPoster(show) || showHero(show);
}

/** Alt text that matches what showCardImage() returned. */
export function showCardAlt(show) {
  const name = show?.title || show?.venue || 'the show';
  return showPoster(show) ? `${name} show poster` : `Vanylla Godzylla live photo (${name})`;
}

export const showPath = (show) => `/shows/${encodeURIComponent(show.slug)}`;

/** Legacy gallery {folder, count} → ["/DP1129PHOTOS/Image01.webp", …] (strict ImageNN naming). */
export function legacyPhotoUrls(gallery) {
  if (!gallery || !gallery.folder || !(gallery.count > 0)) return [];
  return Array.from({ length: gallery.count }, (_, i) =>
    `/${gallery.folder}/Image${String(i + 1).padStart(2, '0')}.webp`);
}

export const legacyPhotoCount = (show) => (show?.legacyGallery?.count > 0 ? show.legacyGallery.count : 0);

/** "@vanylla.godzylla" from the Instagram URL in src/config/social.js. */
export function instagramHandle() {
  const m = String(SOCIAL.instagram || '').match(/instagram\.com\/([^/?#]+)/i);
  return m ? `@${m[1]}` : 'Instagram';
}

/**
 * Photos for a show or album, as grid items:
 *   { key, src?, photo?, alt, caption, credit }
 * Manifest album (show.album or albumSlug) first; legacy /<FOLDER>/ImageNN.webp gallery as fallback.
 * Returns { items, loading, source: 'album'|'legacy'|'none', album }.
 */
export function useShowPhotos(show, albumSlug) {
  const slug = albumSlug || show?.album || null;
  const { data: album, loading } = useAlbum(slug);
  const label = show?.title || album?.title || 'the show';

  if (album && Array.isArray(album.photos) && album.photos.length) {
    return {
      source: 'album',
      loading: false,
      album,
      items: album.photos.map((p, i) => ({
        key: p.id || `p${i}`,
        photo: p,
        alt: p.alt || `Vanylla Godzylla live at ${label}, photo ${i + 1}`,
        caption: p.caption || '',
        credit: p.credit || album.credit || null,
      })),
    };
  }
  const urls = legacyPhotoUrls(show?.legacyGallery);
  if (urls.length) {
    return {
      source: 'legacy',
      loading: false,
      album: null,
      items: urls.map((src, i) => ({
        key: src,
        src,
        alt: `Vanylla Godzylla live at ${label}, photo ${i + 1}`,
        caption: '',
        credit: null,
      })),
    };
  }
  return { source: 'none', loading: Boolean(slug) && loading, album: null, items: [] };
}

/** One-line description of what a show page offers (only claims what exists). */
export function showExtrasLabel(show) {
  const parts = [];
  if (show?.setlist?.length) parts.push('Setlist');
  if (legacyPhotoCount(show) || show?.album) parts.push('Photos');
  if (showVideos(show).length) parts.push('Videos');
  return parts.join(' · ');
}

// Button styles shared by the show pages (one primary CTA per hero).
export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-full bg-green-500 px-7 py-3 text-lg font-bold text-black shadow-[0_0_25px_rgba(34,197,94,0.45)] transition hover:bg-green-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
export const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 rounded-full border-2 border-purple-500 px-6 py-3 font-bold text-purple-100 transition hover:border-green-400 hover:text-green-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400';
