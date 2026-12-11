import React from 'react';
import { Link } from 'react-router-dom';
import siteImages from './media/siteImages.json';
import { normalizeSrc, resolveImage } from './media/imageSources.js';

// React 19 knows `fetchPriority`; React 18 only passes the lowercase attribute through.
const FETCH_PRIORITY = Number(React.version.split('.')[0]) >= 19 ? 'fetchPriority' : 'fetchpriority';

/**
 * Art-directed, optimized full-bleed image for heroes: one <picture> with an optional mobile crop.
 * Uses the AVIF/WebP derivatives from src/media/siteImages.json (falls back to the original path).
 *
 *   <HeroPicture src="/HeroImg1.jpeg" mobileSrc="/gal11.webp" alt="…" priority className="absolute inset-0 …" />
 *
 * - `priority`: eager + fetchpriority=high (the page's LCP image only). Otherwise lazy unless `loading` is set.
 * - `sizes` defaults to 100vw (pass e.g. "50vw" for a blurred background to fetch a smaller file).
 */
export function HeroPicture({
  src,
  mobileSrc,
  alt = '',
  priority = false,
  loading,
  sizes = '100vw',
  mobileQuery = '(max-width: 768px)',
  className,
  style,
}) {
  const desk = resolveImage({ src, map: siteImages });
  const mob = mobileSrc ? resolveImage({ src: mobileSrc, map: siteImages }) : null;
  const imgProps = {
    alt,
    className,
    style,
    loading: loading ?? (priority ? 'eager' : 'lazy'),
    decoding: priority ? 'sync' : 'async',
    ...(priority ? { [FETCH_PRIORITY]: 'high' } : null),
  };
  const mobileSources = mobileSrc
    ? (mob
      ? [
        mob.avifSrcSet && <source key="ma" media={mobileQuery} type="image/avif" srcSet={mob.avifSrcSet} sizes={sizes} />,
        mob.webpSrcSet && <source key="mw" media={mobileQuery} type="image/webp" srcSet={mob.webpSrcSet} sizes={sizes} />,
      ]
      : [<source key="mo" media={mobileQuery} srcSet={normalizeSrc(mobileSrc)} />])
    : null;

  return (
    <picture style={{ display: 'contents' }}>
      {mobileSources}
      {desk?.avifSrcSet && <source type="image/avif" srcSet={desk.avifSrcSet} sizes={sizes} />}
      {desk?.webpSrcSet && <source type="image/webp" srcSet={desk.webpSrcSet} sizes={sizes} />}
      <img
        src={desk ? desk.fallback : normalizeSrc(src)}
        width={desk?.width}
        height={desk?.height}
        {...imgProps}
      />
    </picture>
  );
}

const HEIGHTS = {
  short: 'min-h-[46vh] md:min-h-[52vh]',
  medium: 'min-h-[62vh] md:min-h-[68vh]',
  tall: 'min-h-[72vh] md:min-h-[78vh]',
};

const CTA_PRIMARY =
  'inline-flex items-center justify-center rounded-full bg-green-500 px-7 py-3 font-extrabold uppercase tracking-wider text-black shadow-[0_0_25px_rgba(34,197,94,0.45)] transition hover:bg-green-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-300';
const CTA_SECONDARY =
  'inline-flex items-center justify-center rounded-full border-2 border-purple-400 bg-black/50 px-6 py-[10px] font-bold uppercase tracking-wider text-purple-100 backdrop-blur-sm transition hover:border-green-400 hover:text-green-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-purple-300';

/** CTA link: { label, to } (internal route) or { label, href } (external, opens in a new tab). */
export function HeroCta({ cta, variant = 'primary', className = '' }) {
  if (!cta || !cta.label || !(cta.to || cta.href)) return null;
  const cls = `${variant === 'primary' ? CTA_PRIMARY : CTA_SECONDARY} ${className}`;
  if (cta.to) {
    return <Link to={cta.to} className={cls} onClick={cta.onClick}>{cta.label}</Link>;
  }
  const external = /^https?:\/\//i.test(cta.href);
  return (
    <a
      href={cta.href}
      className={cls}
      onClick={cta.onClick}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : null)}
    >
      {cta.label}
      {external && <span className="sr-only"> (opens in a new tab)</span>}
    </a>
  );
}

/**
 * Page hero: full-bleed live photo + neon glow title (one <h1>) + optional CTA(s).
 *
 * New props: title, subtitle, image (siteImages path), mobileImage?, imageAlt?,
 *   cta?: {label, to|href}, secondaryCta?, height?: 'short' | 'medium' | 'tall' (default 'medium'),
 *   priority (default true — the hero is normally the LCP image).
 * Legacy props still honored: gradientClass, titleColor ("purple"|"green"), titleFont, imageClass,
 *   minHeight (an explicit Tailwind height class wins over `height`), textPositionClass, children.
 */
export default function PageHero({
  image,
  mobileImage,
  imageAlt = '',
  title,
  subtitle,
  cta,
  secondaryCta,
  height,
  priority = true,
  children,
  gradientClass,
  titleColor = 'purple',
  titleFont = '',
  imageClass,
  minHeight,
  textPositionClass = 'items-center',
}) {
  const titleColorClass =
    titleColor === 'green'
      ? 'text-green-400 drop-shadow-[0_0_40px_rgba(0,255,0,0.5)]'
      : 'text-purple-200 drop-shadow-[0_0_40px_rgba(192,132,252,0.6)]';
  const heightClass = minHeight || HEIGHTS[height] || HEIGHTS.medium;

  return (
    <section className={`relative ${heightClass} w-full overflow-hidden flex ${textPositionClass} justify-center text-white font-sans`}>
      {image && (
        <HeroPicture
          src={image}
          mobileSrc={mobileImage}
          alt={imageAlt}
          priority={priority}
          className={`absolute inset-0 w-full h-full object-cover ${imageClass || 'brightness-50 scale-105 transition'}`}
        />
      )}
      <div className={`absolute inset-0 ${gradientClass || 'bg-gradient-to-t from-black via-black/30 to-transparent'} z-0`} />
      <div className="relative z-10 px-6 pt-28 pb-12 text-center max-w-4xl mx-auto">
        {title && (
          <h1 className={`text-5xl md:text-6xl font-extrabold mb-4 ${titleFont} uppercase tracking-wide ${titleColorClass}`}>
            {title}
          </h1>
        )}
        {subtitle && (
          <p className="text-2xl md:text-3xl text-green-400 italic mb-4 tracking-wider drop-shadow">
            {subtitle}
          </p>
        )}
        {(cta || secondaryCta) && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
            <HeroCta cta={cta} />
            <HeroCta cta={secondaryCta} variant="secondary" />
          </div>
        )}
        {children}
      </div>
    </section>
  );
}
