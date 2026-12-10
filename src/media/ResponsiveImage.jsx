import React, { useState } from 'react';
import siteImages from './siteImages.json';
import { normalizeSrc, resolveImage } from './imageSources.js';

// React 19 knows `fetchPriority`; React 18 only passes the lowercase attribute through without a warning.
const FETCH_PRIORITY = Number(React.version.split('.')[0]) >= 19 ? 'fetchPriority' : 'fetchpriority';

const warned = new Set();

/**
 * Responsive <picture> for site images (keys of siteImages.json, e.g. "/music5.png")
 * or for a media-manifest Photo object (`photo` prop, from useAlbum()).
 *
 *   <ResponsiveImage src="/HeroImg1.jpeg" alt="…" sizes="100vw" priority className="w-full h-full object-cover" />
 *   <ResponsiveImage photo={photo} sizes="(min-width: 768px) 33vw, 50vw" className="…" />
 *
 * - `className`/`style` go on the <img> (the <picture> wrapper is display:contents),
 *   so existing Tailwind classes keep working.
 * - width/height come from the map (no CLS); pass width/height to override.
 * - lazy + async decoding by default; `priority` → eager, fetchpriority=high, decoding=sync (use for the LCP image only).
 * - Unmapped src → plain <img> with the same defaults (and a dev-only warning).
 */
export default function ResponsiveImage({
  src,
  photo,
  alt,
  sizes = '100vw',
  priority = false,
  className,
  style,
  width,
  height,
  onLoad,
  pictureClassName,
  loading,
  decoding,
  ...rest
}) {
  const [loaded, setLoaded] = useState(false);
  const resolved = resolveImage({ src, photo, map: siteImages });
  const altText = alt ?? resolved?.alt ?? '';

  if (import.meta.env?.DEV) {
    if (alt == null && !resolved?.alt && !warned.has(`alt:${src}`)) {
      warned.add(`alt:${src}`);
      console.warn(`[ResponsiveImage] missing alt for ${src ?? photo?.id} (use alt="" for decorative images)`);
    }
    if (!resolved && src && !warned.has(src)) {
      warned.add(src);
      console.warn(`[ResponsiveImage] "${src}" is not in src/media/siteImages.json — run "node scripts/optimize-images.mjs". Rendering a plain <img>.`);
    }
  }

  const common = {
    alt: altText,
    loading: loading ?? (priority ? 'eager' : 'lazy'),
    decoding: decoding ?? (priority ? 'sync' : 'async'),
    className,
    ...(priority ? { [FETCH_PRIORITY]: 'high' } : null),
    ...rest,
  };

  if (!resolved) {
    return (
      <img
        src={normalizeSrc(src)}
        width={width}
        height={height}
        style={style}
        onLoad={onLoad}
        {...common}
      />
    );
  }

  const handleLoad = (e) => {
    setLoaded(true);
    onLoad?.(e);
  };
  const lqipStyle = resolved.lqip && !loaded
    ? { backgroundImage: `url("${resolved.lqip}")`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' }
    : null;

  return (
    <picture className={pictureClassName} style={pictureClassName ? undefined : { display: 'contents' }}>
      {resolved.avifSrcSet && <source type="image/avif" srcSet={resolved.avifSrcSet} sizes={sizes} />}
      {resolved.webpSrcSet && <source type="image/webp" srcSet={resolved.webpSrcSet} sizes={sizes} />}
      <img
        src={resolved.fallback}
        width={width ?? resolved.width}
        height={height ?? resolved.height}
        style={lqipStyle ? { ...lqipStyle, ...style } : style}
        onLoad={handleLoad}
        {...common}
      />
    </picture>
  );
}
