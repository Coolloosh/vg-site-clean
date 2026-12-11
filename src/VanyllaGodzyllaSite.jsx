// Home: live-photo hero carousel → latest release → shows → merch → gallery.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import GalleryTeaser from './GalleryTeaser';
import UpcomingShows from './UpcomingShows';
import MerchTeaser from './MerchTeaser';
import { HeroCta, HeroPicture } from './PageHero';
import ResponsiveImage from './media/ResponsiveImage';
import useReleases from './data/useReleases';
import useShows, { formatShowDate } from './data/useShows';
import usePageMeta from './hooks/usePageMeta';
import { playRadio } from './components/RadioPlayer';
import { formatReleaseDate, isNewRelease, isRemoteUrl, RELEASE_TYPE_LABEL } from './data/bandFacts';

const HERO_SLIDES = [
  { desktop: '/HeroImg1.jpeg', mobile: '/gal11.webp', alt: 'Vanylla Godzylla playing live under purple stage lights' },
  { desktop: '/HeroImg2.png', mobile: '/gal10.webp', alt: 'Vanylla Godzylla on stage, crowd in front' },
  { desktop: '/HeroImg3.png', mobile: '/gal4.jpg', alt: 'Guitarist mid-riff under colored stage lights' },
  { desktop: '/HeroImg4.png', mobile: '/gal5.webp', alt: 'Vanylla Godzylla guitars lit in blue' },
];
const ROTATE_MS = 9000;
const PRELOAD_BEFORE_MS = 2500; // mount (and fetch) the next slide this long before it shows

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return undefined;
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return reduced;
}

function HeroCarousel({ primaryCta, secondaryCta, eyebrow }) {
  const [index, setIndex] = useState(0);
  const [mounted, setMounted] = useState(() => new Set([0])); // slides whose <img> exists (= fetched)
  const [paused, setPaused] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const touch = useRef(null);
  const n = HERO_SLIDES.length;

  const mount = useCallback((i) => setMounted((s) => (s.has(i) ? s : new Set(s).add(i))), []);
  const go = useCallback((i) => {
    const t = (i + n) % n;
    mount(t);
    setIndex(t);
  }, [mount, n]);

  useEffect(() => {
    if (reducedMotion || paused) return undefined;
    const pre = setTimeout(() => mount((index + 1) % n), ROTATE_MS - PRELOAD_BEFORE_MS);
    const adv = setTimeout(() => setIndex((index + 1) % n), ROTATE_MS);
    return () => { clearTimeout(pre); clearTimeout(adv); };
  }, [index, paused, reducedMotion, mount, n]);

  const onTouchStart = (e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 50) go(dx > 0 ? index - 1 : index + 1);
    touch.current = null;
  };

  return (
    <section
      id="home"
      aria-roledescription="carousel"
      aria-label="Live photos"
      className="relative flex min-h-[78svh] md:min-h-[82vh] flex-col items-center justify-end overflow-hidden pb-14 pt-32 text-center touch-pan-y"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {HERO_SLIDES.map((s, i) => (mounted.has(i) ? (
        <HeroPicture
          key={s.desktop}
          src={s.desktop}
          mobileSrc={s.mobile}
          alt={i === index ? s.alt : ''}
          priority={i === 0}
          loading="eager"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${i === index ? 'opacity-100' : 'opacity-0'}`}
        />
      ) : null))}

      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-black/10" />

      <button
        type="button"
        onClick={() => go(index - 1)}
        className="hidden sm:flex absolute left-4 sm:left-8 top-1/2 -translate-y-1/2 z-20 h-12 w-12 items-center justify-center rounded-full text-4xl text-white hover:text-green-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-300 transition"
        aria-label="Previous photo"
      >
        <span aria-hidden="true">‹</span>
      </button>
      <button
        type="button"
        onClick={() => go(index + 1)}
        className="hidden sm:flex absolute right-4 sm:right-8 top-1/2 -translate-y-1/2 z-20 h-12 w-12 items-center justify-center rounded-full text-4xl text-white hover:text-green-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-300 transition"
        aria-label="Next photo"
      >
        <span aria-hidden="true">›</span>
      </button>

      <div className="relative z-10 mx-auto max-w-3xl px-6 text-purple-200">
        <h1 className="mb-3 text-5xl sm:text-6xl md:text-7xl font-extrabold leading-tight tracking-wide drop-shadow-[0_0_40px_rgba(255,255,255,.4)]">
          Vanylla Godzylla
        </h1>
        <p className="mb-6 text-lg sm:text-xl md:text-2xl tracking-wide text-purple-200">
          Heavy Riffs. Loud Colors. Zero Apologies.
        </p>
        {eyebrow && <p className="mb-3 text-xs sm:text-sm font-bold uppercase tracking-[0.25em] text-green-300">{eyebrow}</p>}
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
          <HeroCta cta={primaryCta} />
          <HeroCta cta={secondaryCta} variant="secondary" />
        </div>
      </div>

      <div className="absolute bottom-4 left-0 right-0 z-20 flex justify-center gap-2">
        {HERO_SLIDES.map((s, i) => (
          <button
            key={s.desktop}
            type="button"
            onClick={() => go(i)}
            aria-label={`Show photo ${i + 1} of ${n}`}
            aria-current={i === index ? 'true' : undefined}
            className="flex h-6 w-6 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-300 rounded"
          >
            <span className={`block h-1.5 rounded-full transition-all ${i === index ? 'w-6 bg-green-400' : 'w-3 bg-purple-300/60'}`} />
          </button>
        ))}
      </div>
    </section>
  );
}

function ReleaseArt({ release, className }) {
  const src = release.cover || release.artworkUrl;
  if (!src) return null;
  const alt = `${release.title} cover art`;
  if (isRemoteUrl(src)) {
    return <img src={src} alt={alt} width="640" height="640" loading="lazy" decoding="async" className={className} />;
  }
  return <ResponsiveImage src={src} alt={alt} sizes="(min-width: 768px) 28rem, 90vw" className={className} />;
}

function LatestRelease({ release }) {
  if (!release) return null;
  const isNew = isNewRelease(release.releaseDate);
  const typeLabel = RELEASE_TYPE_LABEL[release.type] || 'Release';
  const firstTrack = release.tracks?.[0];
  return (
    <section id="album" aria-labelledby="latest-heading" className="relative w-full border-t border-purple-800 bg-gradient-to-b from-black via-gray-950 to-black px-6 py-20">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 md:grid-cols-2 md:gap-12">
        <div className="text-center md:text-left">
          <p className="mb-2 text-sm font-bold uppercase tracking-[0.25em] text-purple-300">
            {isNew ? `New ${typeLabel.toLowerCase()}` : 'Latest release'}
          </p>
          <h2 id="latest-heading" className="mb-3 text-4xl md:text-6xl font-extrabold text-green-400 drop-shadow-[0_0_25px_rgba(34,197,94,0.35)]">
            {release.title}
          </h2>
          <p className="mb-6 text-lg text-purple-100">
            {typeLabel}
            {release.releaseDate && <> · Released {formatReleaseDate(release.releaseDate)}</>}
          </p>
          <div className="flex flex-wrap justify-center gap-3 md:justify-start">
            {release.spotifyUrl && (
              <a
                href={release.spotifyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block rounded-full bg-green-500 px-6 py-3 font-bold text-black shadow-md transition hover:bg-green-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-300"
              >
                Listen on Spotify<span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
            <Link
              to={`/music/${firstTrack && release.type === 'single' ? firstTrack.slug : release.slug}`}
              className="inline-block rounded-full border-2 border-purple-400 px-6 py-[10px] font-bold text-purple-100 transition hover:border-green-400 hover:text-green-300"
            >
              {release.type === 'album' ? 'Tracklist & lyrics' : 'Lyrics & more'}
            </Link>
          </div>
          <p className="mt-8 text-purple-200">
            Or spin <em>Where The Angels Burn</em> right here on{' '}
            <button
              type="button"
              onClick={() => playRadio()}
              className="font-bold text-green-400 underline underline-offset-4 hover:text-green-300"
            >
              V.G. Radio ▶
            </button>
          </p>
          <p className="mt-3">
            <Link to="/music" className="text-sm font-semibold text-green-400 hover:text-green-300 hover:underline">
              Full discography →
            </Link>
          </p>
        </div>
        <div className="flex justify-center">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-purple-800 shadow-2xl md:hover:scale-[1.03] md:hover:shadow-purple-500 transition-transform duration-300">
            <ReleaseArt release={release} className="aspect-square h-auto w-full object-cover" />
          </div>
        </div>
      </div>
    </section>
  );
}

export default function VanyllaGodzyllaSite() {
  const { latest } = useReleases();
  const { upcoming } = useShows();
  const nextShow = upcoming[0];
  const [showVigPrompt, setShowVigPrompt] = useState(false);

  usePageMeta({
    description: 'Vanylla Godzylla is a Delaware rock band. Stream the music, catch a live show, grab merch and join the fan list.',
    canonicalPath: '/',
  });

  useEffect(() => {
    let timer;
    try {
      if (!localStorage.getItem('vigPrompt')) {
        timer = setTimeout(() => {
          setShowVigPrompt(true);
          try { localStorage.setItem('vigPrompt', 'true'); } catch { /* private mode */ }
        }, 15000);
      }
    } catch { /* storage blocked */ }
    return () => clearTimeout(timer);
  }, []);

  const latestTrack = latest?.type === 'single' ? latest.tracks?.[0] : null;
  const primaryCta = latest
    ? { label: `Listen to ${latest.title}`, to: `/music/${latestTrack?.slug || latest.slug}` }
    : { label: 'Listen now', to: '/music' };
  const secondaryCta = nextShow
    ? { label: `Next show: ${formatShowDate(nextShow, { weekday: false, year: false })}`, to: `/shows/${nextShow.slug}` }
    : { label: 'Book us', to: '/booking' };
  const eyebrow = latest && isNewRelease(latest.releaseDate)
    ? `New ${(RELEASE_TYPE_LABEL[latest.type] || 'release').toLowerCase()} out ${formatReleaseDate(latest.releaseDate)}`
    : null;

  return (
    <div className="min-h-screen overflow-x-hidden bg-black font-sans text-white">
      <HeroCarousel primaryCta={primaryCta} secondaryCta={secondaryCta} eyebrow={eyebrow} />

      <LatestRelease release={latest} />
      <UpcomingShows />
      <MerchTeaser />
      <GalleryTeaser />

      {showVigPrompt && (
        <div
          role="dialog"
          aria-label="Join the fan club"
          className="fixed bottom-20 left-3 sm:bottom-6 sm:left-6 z-40 max-w-[17rem] rounded-xl bg-purple-800 p-4 pr-10 text-white shadow-lg animate-fade-in"
        >
          <p className="mb-3 text-sm">Want early access to merch &amp; exclusive content?</p>
          <Link
            to="/fanclub"
            className="inline-block rounded-full bg-green-500 px-4 py-2 font-bold text-black shadow hover:bg-green-400"
          >
            Become a V.I.G.
          </Link>
          <button
            type="button"
            onClick={() => setShowVigPrompt(false)}
            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-xl font-bold text-white hover:bg-purple-700"
            aria-label="Dismiss fan club invite"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      )}
    </div>
  );
}
