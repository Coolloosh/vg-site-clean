// Home "Gallery" strip: photos / videos toggle, swipeable two-row strip, lightbox.
// Video tiles are YouTube thumbnails; the player only loads after a click (no hidden iframes).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ResponsiveImage from './media/ResponsiveImage';
import YouTubeFacade from './components/YouTubeFacade';

const galleryImages = [
  { src: '/gal1.jpeg', caption: '' },
  { src: '/gal2.JPG', caption: 'Backstage Mayhem' },
  { src: '/gal3.JPG', caption: 'Monster Riff Night' },
  { src: '/music5.png', caption: 'Green Room Glow' },
  { src: '/gal5.JPG', caption: 'Festival Chaos' },
  { src: '/music2.png', caption: 'Purple Reign' },
  { src: '/graphic1.JPG', caption: 'Encore Madness' },
  { src: '/graphic2.JPG', caption: 'Wall of Sound' },
  { src: '/graphic3.JPG', caption: 'Stomp Night' },
  { src: '/graphic4.JPG', caption: 'Neon Rage' },
];

const allVideoIds = [
  '9zDsu2xnZ4o', 'y24aql36I58', 'x7QgbM5OP8w', 'QnmqPBqNzJg',
  'I1LZYzhfbrY', 'IG80oxtxufw', 'lKAoMPVZjPA',
];

const photoAlt = (p, i) => (p.caption ? `Vanylla Godzylla live: ${p.caption}` : `Vanylla Godzylla live photo ${i + 1}`);
const videoTitle = (i) => `Vanylla Godzylla live video ${i + 1}`;

const TAB = 'px-4 py-2 text-sm font-bold uppercase tracking-wider transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-300';

function pairs(list) {
  const out = [];
  for (let i = 0; i < list.length; i += 2) out.push([i, i + 1].filter((j) => j < list.length));
  return out;
}

function Lightbox({ mode, index, onClose, onPrev, onNext }) {
  const closeRef = useRef(null);
  const touchX = useRef(null);

  useEffect(() => {
    const prevFocus = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') onPrev();
      else if (e.key === 'ArrowRight') onNext();
    };
    document.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      prevFocus?.focus?.();
    };
  }, [onClose, onPrev, onNext]);

  const photo = mode === 'photos' ? galleryImages[index] : null;
  const label = photo ? photoAlt(photo, index) : videoTitle(index);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-black/95 px-4"
      onTouchStart={(e) => { touchX.current = e.changedTouches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 50) (dx < 0 ? onNext : onPrev)();
        touchX.current = null;
      }}
    >
      <button ref={closeRef} type="button" onClick={onClose} className="absolute right-4 top-4 h-12 w-12 text-4xl text-white hover:text-green-400" aria-label="Close">
        <span aria-hidden="true">×</span>
      </button>
      <button type="button" onClick={onPrev} className="absolute left-1 sm:left-4 top-1/2 z-10 -translate-y-1/2 px-3 py-2 text-4xl text-white hover:text-purple-400" aria-label="Previous">
        <span aria-hidden="true">‹</span>
      </button>
      {photo ? (
        <>
          <ResponsiveImage
            key={photo.src}
            src={photo.src}
            alt={label}
            sizes="90vw"
            loading="eager"
            className="max-h-[80vh] max-w-[88vw] w-auto h-auto rounded-xl object-contain shadow-xl"
          />
          {photo.caption && <p className="mt-4 text-center text-lg text-purple-200">{photo.caption}</p>}
        </>
      ) : (
        <div className="w-[88vw] max-w-[800px]">
          <YouTubeFacade key={allVideoIds[index]} id={allVideoIds[index]} title={label} className="rounded-xl border border-purple-500 shadow-lg" />
        </div>
      )}
      <button type="button" onClick={onNext} className="absolute right-1 sm:right-4 top-1/2 z-10 -translate-y-1/2 px-3 py-2 text-4xl text-white hover:text-purple-400" aria-label="Next">
        <span aria-hidden="true">›</span>
      </button>
    </div>
  );
}

export default function GalleryTeaser() {
  const [mode, setMode] = useState('photos');
  const [lightbox, setLightbox] = useState(null); // index or null
  const scrollRef = useRef(null);
  const isPhotos = mode === 'photos';
  const count = isPhotos ? galleryImages.length : allVideoIds.length;

  const close = useCallback(() => setLightbox(null), []);
  const prev = useCallback(() => setLightbox((i) => (i === null ? i : (i - 1 + count) % count)), [count]);
  const next = useCallback(() => setLightbox((i) => (i === null ? i : (i + 1) % count)), [count]);

  const scroll = (dir) => {
    const el = scrollRef.current;
    if (el) el.scrollBy({ left: (dir === 'left' ? -1 : 1) * 404, behavior: 'smooth' });
  };

  const switchMode = (m) => {
    setMode(m);
    if (scrollRef.current) scrollRef.current.scrollLeft = 0;
  };

  const moreLink = (
    <Link
      to={isPhotos ? '/gallery/photos' : '/gallery/videos'}
      className="text-sm sm:text-base font-semibold tracking-wide text-green-400 transition hover:text-green-300"
    >
      {isPhotos ? 'More photos →' : 'More videos →'}
    </Link>
  );

  const tile = 'block h-40 sm:h-48 w-full overflow-hidden rounded-xl border border-purple-800 shadow-md transition-transform duration-300 ease-out md:hover:scale-[1.03] md:hover:shadow-purple-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-400';

  return (
    <section id="gallery" aria-labelledby="home-gallery-heading" className="mx-auto max-w-7xl border-t border-purple-800/40 bg-black px-4 py-20 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h2 id="home-gallery-heading" className="text-4xl font-extrabold uppercase tracking-wide text-purple-400">Gallery</h2>
        <div className="order-3 sm:order-2 flex items-center overflow-hidden rounded-md border border-purple-800 bg-gradient-to-br from-gray-950 via-black to-gray-900 shadow-inner shadow-purple-900" role="group" aria-label="Gallery type">
          <button type="button" onClick={() => switchMode('photos')} aria-pressed={isPhotos} className={`${TAB} ${isPhotos ? 'bg-purple-700 text-green-300 shadow-inner' : 'text-purple-300 hover:text-white'}`}>
            Photos
          </button>
          <div className="h-5 w-px bg-purple-600 opacity-50" />
          <button type="button" onClick={() => switchMode('videos')} aria-pressed={!isPhotos} className={`${TAB} ${!isPhotos ? 'bg-purple-700 text-green-300 shadow-inner' : 'text-purple-300 hover:text-white'}`}>
            Videos
          </button>
        </div>
        <div className="order-2 sm:order-3">{moreLink}</div>
      </div>

      <div className="relative rounded-2xl border border-purple-900/50 bg-gradient-to-b from-black via-gray-950 to-black p-4 shadow-2xl">
        <ul
          ref={scrollRef}
          key={mode}
          className="flex snap-x snap-mandatory gap-4 sm:gap-6 overflow-x-auto overscroll-x-contain scroll-smooth scrollbar-hide animate-fade-in"
        >
          {pairs(isPhotos ? galleryImages : allVideoIds).map((col) => (
            <li key={col[0]} className="flex w-[78vw] max-w-[380px] shrink-0 snap-start flex-col gap-4 sm:gap-6">
              {col.map((i) => (isPhotos ? (
                <button key={i} type="button" onClick={() => setLightbox(i)} className={tile} aria-label={`Open photo: ${photoAlt(galleryImages[i], i)}`}>
                  <ResponsiveImage
                    src={galleryImages[i].src}
                    alt=""
                    sizes="(min-width: 640px) 380px, 78vw"
                    className="h-full w-full object-cover"
                  />
                </button>
              ) : (
                <button key={i} type="button" onClick={() => setLightbox(i)} className={`${tile} relative`} aria-label={`Play ${videoTitle(i)}`}>
                  <img
                    src={`https://i.ytimg.com/vi/${allVideoIds[i]}/mqdefault.jpg`}
                    alt=""
                    width="320"
                    height="180"
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
                    <span className="flex h-10 w-14 items-center justify-center rounded-xl bg-red-600/90">
                      <svg viewBox="0 0 24 24" className="h-6 w-6 text-white" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                    </span>
                  </span>
                </button>
              )))}
            </li>
          ))}
        </ul>

        <div className="mt-4 hidden justify-end gap-4 sm:flex">
          <button type="button" onClick={() => scroll('left')} className="rounded-lg bg-gray-800 p-2 text-purple-300 shadow-md transition-all hover:bg-purple-700 hover:text-white" aria-label={`Scroll ${mode} left`}>
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => scroll('right')} className="rounded-lg bg-gray-800 p-2 text-purple-300 shadow-md transition-all hover:bg-purple-700 hover:text-white" aria-label={`Scroll ${mode} right`}>
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        </div>
      </div>

      {lightbox !== null && <Lightbox mode={mode} index={lightbox} onClose={close} onPrev={prev} onNext={next} />}
    </section>
  );
}
