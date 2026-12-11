// Shared UI for the show and gallery pages (Wave 2 · P2): hero, cards, empty state,
// paginated photo grid and an accessible lightbox. No framer-motion here (galleries stay light).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ResponsiveImage from '../media/ResponsiveImage.jsx';

const CARD_SIZES = '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw';
const THUMB_SIZES = '(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw';

/** Page hero: full-bleed live photo (LCP, priority), glow title, optional CTA row. ~60–75vh. */
export function ShowsHero({ image, alt, eyebrow, title, subtitle, children, imageClassName = 'object-center' }) {
  return (
    <section className="relative w-full min-h-[440px] h-[66vh] md:h-[72vh] max-h-[760px] flex items-end justify-center overflow-hidden bg-black">
      <ResponsiveImage
        src={image}
        alt={alt}
        sizes="100vw"
        priority
        className={`absolute inset-0 w-full h-full object-cover brightness-50 scale-105 ${imageClassName}`}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/20 to-black" aria-hidden="true" />
      <div className="relative z-10 w-full max-w-4xl mx-auto px-6 pt-32 pb-12 text-center animate-fade-in">
        {eyebrow && (
          <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.3em] text-green-400 mb-3">{eyebrow}</p>
        )}
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold uppercase tracking-wide text-purple-200 break-words drop-shadow-[0_0_40px_rgba(192,132,252,0.6)]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-4 text-xl md:text-2xl italic tracking-wide text-purple-100 drop-shadow-[0_0_25px_rgba(0,255,0,0.3)]">
            {subtitle}
          </p>
        )}
        {children && <div className="mt-8 flex flex-wrap items-center justify-center gap-4">{children}</div>}
      </div>
    </section>
  );
}

/** Card with poster/photo art on top (posters as card backgrounds = brand look). */
export function MediaCard({ to, image, photo, imageAlt, eyebrow, title, meta, children, imageClassName = 'object-center' }) {
  return (
    <article className="group relative flex flex-col bg-gray-900 rounded-2xl border border-purple-700 shadow-xl overflow-hidden transition md:hover:shadow-purple-600 md:hover:-translate-y-1 focus-within:ring-2 focus-within:ring-green-400">
      <Link to={to} className="block focus:outline-none">
        <div className="h-64 overflow-hidden bg-black">
          <ResponsiveImage
            src={photo ? undefined : image}
            photo={photo}
            alt={imageAlt}
            sizes={CARD_SIZES}
            className={`w-full h-64 object-cover transition-transform duration-300 md:group-hover:scale-105 ${imageClassName}`}
          />
        </div>
        <div className="p-5">
          {eyebrow && <p className="text-green-400 text-lg font-bold">{eyebrow}</p>}
          <h3 className="text-white text-xl font-semibold mt-1">{title}</h3>
          {meta && <p className="text-sm text-purple-200 mt-2">{meta}</p>}
        </div>
      </Link>
      {children && <div className="px-5 pb-5 mt-auto">{children}</div>}
    </article>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-purple-600 bg-purple-950/20 px-6 py-12 text-center">
      <p className="text-2xl md:text-3xl font-extrabold text-green-400 drop-shadow-[0_0_20px_rgba(34,197,94,0.35)]">{title}</p>
      {children && <div className="mt-4 text-lg text-gray-200 space-y-4">{children}</div>}
    </div>
  );
}

/** Fullscreen viewer: Esc closes, ←/→ navigate, swipe on touch, focus trapped and restored. */
export function Lightbox({ items, index, onClose, onIndex, label = 'Photo viewer' }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const touchX = useRef(null);
  const count = items.length;
  const item = items[index];

  const go = useCallback((delta) => {
    if (count > 1) onIndex((index + delta + count) % count);
  }, [count, index, onIndex]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'Tab' && dialogRef.current) {
        const focusables = [...dialogRef.current.querySelectorAll('button, a[href]')];
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, onClose]);

  if (!item) return null;
  const onTouchStart = (e) => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = touchX.current - e.changedTouches[0].clientX;
    if (dx > 50) go(1);
    else if (dx < -50) go(-1);
    touchX.current = null;
  };
  const navBtn = 'absolute top-1/2 -translate-y-1/2 z-10 flex h-12 w-12 items-center justify-center rounded-full bg-black/60 text-3xl text-white hover:text-green-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-400';

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-[1000] flex flex-col items-center justify-center bg-black/95 px-4 py-16"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-4 right-4 z-10 flex h-12 w-12 items-center justify-center rounded-full bg-black/60 text-4xl leading-none text-white hover:text-green-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-400"
      >
        ×
      </button>
      {count > 1 && (
        <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={`${navBtn} left-2 sm:left-4`}>‹</button>
      )}
      <figure className="flex max-h-full max-w-full flex-col items-center">
        {item.photo ? (
          <ResponsiveImage
            photo={item.photo}
            alt={item.alt}
            sizes="92vw"
            loading="eager"
            className="max-h-[78vh] max-w-[92vw] w-auto h-auto object-contain rounded-lg border border-purple-700 shadow-xl"
          />
        ) : (
          <img
            src={item.src}
            alt={item.alt}
            decoding="async"
            className="max-h-[78vh] max-w-[92vw] object-contain rounded-lg border border-purple-700 shadow-xl"
          />
        )}
        <figcaption className="mt-4 max-w-xl text-center text-sm text-gray-200">
          {item.caption && <span className="block">{item.caption}</span>}
          {item.credit && <span className="block text-purple-200">Photo: {item.credit}</span>}
          {count > 1 && <span className="block text-gray-400 mt-1" aria-live="polite">{index + 1} / {count}</span>}
        </figcaption>
      </figure>
      {count > 1 && (
        <button type="button" onClick={() => go(1)} aria-label="Next photo" className={`${navBtn} right-2 sm:right-4`}>›</button>
      )}
    </div>
  );
}

/**
 * <img> that is only created when it is about to scroll into view (IntersectionObserver, 300px margin).
 * Native loading="lazy" starts fetches 1250–2500px ahead, which for full-size legacy gallery files
 * (0.4–2.6 MB each) means a whole page of originals on first paint.
 */
function DeferredImg({ src, alt, className }) {
  const ref = useRef(null);
  const [show, setShow] = useState(() => typeof window !== 'undefined' && !('IntersectionObserver' in window));
  useEffect(() => {
    if (show || !ref.current) return undefined;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setShow(true);
        io.disconnect();
      }
    }, { rootMargin: '300px 0px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [show]);
  return show
    ? <img src={src} alt={alt} loading="lazy" decoding="async" className={className} />
    : <span ref={ref} role="img" aria-label={alt} className="block w-full h-full bg-gradient-to-br from-purple-950 via-gray-950 to-black" />;
}

/**
 * Paginated, lazy thumbnail grid (first `pageSize`, then "Load more") with a lightbox.
 * items: [{ key, src? | photo?, alt, caption, credit }] (see useShowPhotos).
 * Legacy items are full-size files (no derivatives until the media pipeline backfills them),
 * so nothing outside the current page is ever rendered.
 */
export function PhotoGrid({ items, pageSize = 24, label = 'Photos' }) {
  const [visible, setVisible] = useState(pageSize);
  const [open, setOpen] = useState(null);
  const shown = items.slice(0, visible);
  const remaining = items.length - shown.length;

  return (
    <>
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {shown.map((item, i) => (
          <li key={item.key}>
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`Open photo ${i + 1} of ${items.length}`}
              className="group block w-full aspect-[4/3] overflow-hidden rounded-xl border border-purple-800 bg-gray-950 shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-green-400"
            >
              {item.photo ? (
                <ResponsiveImage
                  photo={item.photo}
                  alt={item.alt}
                  sizes={THUMB_SIZES}
                  className="w-full h-full object-cover transition-transform duration-300 md:group-hover:scale-105"
                />
              ) : (
                <DeferredImg
                  src={item.src}
                  alt={item.alt}
                  className="w-full h-full object-cover transition-transform duration-300 md:group-hover:scale-105"
                />
              )}
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-col items-center gap-3">
        <p className="text-sm text-gray-300" aria-live="polite">
          Showing {shown.length} of {items.length} photos
        </p>
        {remaining > 0 && (
          <button
            type="button"
            onClick={() => setVisible((v) => v + pageSize)}
            className="rounded-full bg-purple-700 px-6 py-3 font-bold text-white shadow-md hover:bg-purple-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-400"
          >
            Load {Math.min(pageSize, remaining)} more photos
          </button>
        )}
      </div>
      {open !== null && (
        <Lightbox items={items} index={open} onIndex={setOpen} onClose={() => setOpen(null)} label={label} />
      )}
    </>
  );
}
