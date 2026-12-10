// Pure helpers for <ResponsiveImage>. No React here so they are unit-testable.

/** Normalise a site image path the way the map is keyed ("swim.webp" → "/swim.webp"). */
export function normalizeSrc(src) {
  if (typeof src !== 'string' || !src) return src;
  if (/^(?:[a-z]+:|\/\/|\/)/i.test(src)) return src;
  return `/${src.replace(/^\.\//, '')}`;
}

const byWidthEntries = (byWidth) =>
  Object.entries(byWidth ?? {})
    .map(([w, url]) => [Number(w), url])
    .filter(([w, url]) => w > 0 && typeof url === 'string' && url)
    .sort((a, b) => a[0] - b[0]);

/** { 640: "a.webp", 1280: "b.webp" } → "a.webp 640w, b.webp 1280w" */
export function buildSrcSet(byWidth) {
  return byWidthEntries(byWidth).map(([w, url]) => `${url} ${w}w`).join(', ');
}

export function largestUrl(byWidth) {
  const e = byWidthEntries(byWidth);
  return e.length ? e[e.length - 1][1] : null;
}

/**
 * Resolve what to render.
 * @param {{src?: string, photo?: object, map?: Record<string, object>}} input
 * @returns {null | {avifSrcSet: string, webpSrcSet: string, fallback: string, width: number|undefined,
 *   height: number|undefined, lqip: string|null, alt: string|undefined}}
 *   null → render a plain <img src>.
 */
export function resolveImage({ src, photo, map } = {}) {
  let entry = null;
  let alt;
  if (photo && photo.src) {
    entry = { w: photo.w, h: photo.h, lqip: photo.lqip ?? null, avif: photo.src.avif, webp: photo.src.webp };
    alt = photo.alt;
  } else if (src && map) {
    const key = normalizeSrc(src);
    entry = map[key] ?? null;
  }
  if (!entry) return null;
  const avifSrcSet = buildSrcSet(entry.avif);
  const webpSrcSet = buildSrcSet(entry.webp);
  const fallback = largestUrl(entry.webp) ?? largestUrl(entry.avif) ?? (photo ? null : normalizeSrc(src));
  if (!fallback) return null;
  return {
    avifSrcSet,
    webpSrcSet,
    fallback,
    width: entry.w || undefined,
    height: entry.h || undefined,
    lqip: entry.lqip ?? null,
    alt,
  };
}
