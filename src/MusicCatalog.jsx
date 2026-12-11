// /music — discography (newest first) from useReleases(), then the covers we play live.
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHero from './PageHero';
import ResponsiveImage from './media/ResponsiveImage';
import useReleases from './data/useReleases';
import usePageMeta from './hooks/usePageMeta';
import { coverReleases } from './musicData.js';
import { COVERS_URL, SOCIAL } from './config/social';
import { playRadio, RADIO_TRACKS } from './components/RadioPlayer';
import { formatReleaseDate, isNewRelease, isRemoteUrl, isYouTubeId, RELEASE_TYPE_LABEL } from './data/bandFacts';

const COVERS_PREVIEW = 16;
const radioSlugs = new Set(RADIO_TRACKS.map((t) => t.slug).filter(Boolean));

function fmtDuration(ms) {
  if (!ms) return '';
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function Artwork({ release, sizes, className }) {
  const src = release.cover || release.artworkUrl;
  const alt = `${release.title} cover art`;
  if (!src) {
    return <div className={`${className} flex items-center justify-center bg-gradient-to-br from-purple-900 to-black text-2xl font-extrabold text-green-400`}>{release.title}</div>;
  }
  if (isRemoteUrl(src)) {
    return <img src={src} alt={alt} width="640" height="640" loading="lazy" decoding="async" className={className} />;
  }
  return <ResponsiveImage src={src} alt={alt} sizes={sizes} className={className} />;
}

function ListenLinks({ release }) {
  // Only links the data actually has — no invented platforms.
  const links = [
    release.spotifyUrl && { label: 'Spotify', href: release.spotifyUrl },
    release.appleMusicUrl && { label: 'Apple Music', href: release.appleMusicUrl },
    release.youtubeMusicUrl && { label: 'YouTube Music', href: release.youtubeMusicUrl },
  ].filter(Boolean);
  if (!links.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {links.map((l, i) => (
        <a
          key={l.label}
          href={l.href}
          target="_blank"
          rel="noopener noreferrer"
          className={i === 0
            ? 'inline-block rounded-full bg-green-500 px-4 py-2 text-sm font-bold text-black transition hover:bg-green-400'
            : 'inline-block rounded-full border border-purple-400 px-4 py-2 text-sm font-bold text-purple-100 transition hover:border-green-400 hover:text-green-300'}
        >
          Listen on {l.label}<span className="sr-only"> — {release.title} (opens in a new tab)</span>
        </a>
      ))}
    </div>
  );
}

function ReleaseMeta({ release }) {
  const type = RELEASE_TYPE_LABEL[release.type] || 'Release';
  return (
    <p className="text-sm text-purple-200">
      {isNewRelease(release.releaseDate) && <span className="mr-2 rounded bg-green-500 px-1.5 py-0.5 text-xs font-extrabold uppercase text-black">New</span>}
      {type}
      {release.releaseDate && <> · {formatReleaseDate(release.releaseDate)}</>}
      {release.type !== 'single' && release.tracks?.length > 0 && <> · {release.tracks.length} tracks</>}
    </p>
  );
}

function AlbumCard({ release }) {
  const [open, setOpen] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1024px)').matches);
  const listId = `tracks-${release.slug}`;
  const onRadio = release.tracks.some((t) => radioSlugs.has(t.slug));
  return (
    <li id={release.slug} className="col-span-full scroll-mt-28">
      <article className="grid gap-6 rounded-2xl border border-purple-800 bg-gradient-to-br from-gray-950 via-black to-gray-950 p-5 shadow-[0_0_30px_rgba(128,0,128,0.3)] md:grid-cols-[minmax(0,22rem)_1fr] md:p-8">
        <Link to={`/music/${release.slug}`} className="block overflow-hidden rounded-xl border border-purple-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-400">
          <Artwork release={release} sizes="(min-width: 768px) 22rem, 90vw" className="aspect-square h-auto w-full object-cover transition-transform duration-500 md:hover:scale-105" />
        </Link>
        <div className="min-w-0">
          <h3 className="mb-1 text-3xl md:text-4xl font-extrabold text-green-400 drop-shadow-[0_0_10px_rgba(0,255,0,0.3)]">
            <Link to={`/music/${release.slug}`} className="hover:underline">{release.title}</Link>
          </h3>
          <ReleaseMeta release={release} />
          {release.blurb && <p className="mt-3 text-purple-100">{release.blurb}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <ListenLinks release={release} />
            {onRadio && (
              <button
                type="button"
                onClick={() => playRadio()}
                className="inline-block rounded-full border border-green-500 px-4 py-2 text-sm font-bold text-green-300 transition hover:bg-green-500 hover:text-black"
              >
                ▶ Play on V.G. Radio
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={listId}
            className="mt-6 text-sm font-bold uppercase tracking-widest text-purple-300 hover:text-green-300"
          >
            {open ? '▾ Hide tracklist' : `▸ Show tracklist (${release.tracks.length})`}
          </button>
          <ol id={listId} hidden={!open} className="mt-3 divide-y divide-purple-900/60 border-y border-purple-900/60">
            {release.tracks.map((t, i) => (
              <li key={t.slug || i}>
                <Link to={`/music/${t.slug}`} className="flex items-center gap-4 px-2 py-2.5 text-gray-100 hover:bg-purple-950/60 hover:text-green-300">
                  <span className="w-6 text-right text-sm tabular-nums text-gray-400">{t.trackNumber ?? i + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{t.title}</span>
                  {t.lyrics && <span className="hidden text-xs text-purple-300 sm:inline">lyrics</span>}
                  {isYouTubeId(t.youtubeId) && <span className="hidden text-xs text-purple-300 sm:inline">video</span>}
                  <span className="text-xs tabular-nums text-gray-400">{fmtDuration(t.durationMs)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </article>
    </li>
  );
}

function SingleCard({ release }) {
  const track = release.tracks?.[0];
  const pageSlug = track?.slug || release.slug;
  return (
    <li id={release.slug} className="scroll-mt-28">
      <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-purple-800 bg-black shadow-xl transition duration-300 md:hover:scale-[1.02] md:hover:shadow-purple-600">
        <Link to={`/music/${pageSlug}`} className="block overflow-hidden focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-green-400" tabIndex={-1} aria-hidden="true">
          <Artwork release={release} sizes="(min-width: 1024px) 22rem, (min-width: 640px) 45vw, 90vw" className="aspect-square h-auto w-full object-cover transition-transform duration-500 md:hover:scale-105" />
        </Link>
        <div className="flex flex-1 flex-col gap-3 p-4">
          <div>
            <h3 className="text-xl font-extrabold tracking-wide text-green-400">
              <Link to={`/music/${pageSlug}`} className="hover:underline">{release.title}</Link>
            </h3>
            <ReleaseMeta release={release} />
          </div>
          <div className="mt-auto"><ListenLinks release={release} /></div>
        </div>
      </article>
    </li>
  );
}

export default function MusicCatalog() {
  const { releases, latest } = useReleases();
  const [showAllCovers, setShowAllCovers] = useState(false);
  const covers = useMemo(() => [...coverReleases].sort((a, b) => a.title.localeCompare(b.title)), []);
  const visibleCovers = showAllCovers ? covers : covers.slice(0, COVERS_PREVIEW);

  usePageMeta({
    title: 'Music',
    description: 'Vanylla Godzylla’s releases, newest first: the album Where The Angels Burn and the latest singles, with lyrics, videos and Spotify links.',
    image: '/booking1.webp',
    canonicalPath: '/music',
  });

  return (
    <div className="min-h-screen bg-black font-sans text-white">
      <PageHero
        image="/booking1.webp"
        imageAlt=""
        title="Music"
        height="short"
        subtitle={<span className="text-purple-300 text-2xl italic tracking-wide drop-shadow-[0_0_25px_rgba(0,255,0,0.3)] animate-fade-in-slow">Hear ye hear ye...</span>}
        cta={latest ? { label: `Listen to ${latest.title}`, href: latest.spotifyUrl || SOCIAL.spotify } : { label: 'Listen on Spotify', href: SOCIAL.spotify }}
        gradientClass="bg-gradient-to-b from-transparent via-black/10 to-black"
        imageClass="object-[75%_bottom] sm:object-bottom brightness-50"
        titleFont="font-sans font-extrabold tracking-normal"
      />

      <section aria-labelledby="discography-heading" className="mx-auto max-w-6xl px-6 py-12">
        <h2 id="discography-heading" className="mb-8 text-center text-3xl font-bold text-purple-300">Discography</h2>
        <ul className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {releases.map((r) => (r.type === 'single'
            ? <SingleCard key={r.slug} release={r} />
            : <AlbumCard key={r.slug} release={r} />))}
        </ul>
        <p className="mt-8 text-center text-sm text-gray-300">
          All our music is on{' '}
          <a href={SOCIAL.spotify} target="_blank" rel="noopener noreferrer" className="font-semibold text-green-400 hover:underline">
            Spotify<span className="sr-only"> (opens in a new tab)</span>
          </a>.
        </p>
      </section>

      <section aria-labelledby="covers-heading" className="mx-auto mt-8 max-w-6xl px-6 pb-20">
        <h2 id="covers-heading" className="mb-2 text-center text-3xl font-bold text-purple-300">Covers we play live</h2>
        <p className="mx-auto mb-8 max-w-2xl text-center text-gray-300">
          Songs by other artists that show up in our sets. For the full covers show, visit our covers site,{' '}
          <a href={COVERS_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-green-400 hover:underline">
            vgcovers.com<span className="sr-only"> (opens in a new tab)</span>
          </a>.
        </p>
        <ul id="covers-list" className="grid grid-cols-1 gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCovers.map((cover) => (
            <li key={cover.id} className="border-b border-purple-900/60">
              <Link
                to={`/music/covers/${encodeURIComponent(cover.id)}`}
                className="flex items-baseline justify-between gap-3 px-2 py-2 hover:bg-zinc-900"
              >
                <span className="truncate font-semibold text-green-300">{cover.title}</span>
                <span className="shrink-0 truncate text-xs italic text-purple-200">
                  {cover.originalArtist}{isYouTubeId(cover.youtubeId) && <span className="ml-1 not-italic text-gray-400" aria-label="has video"> ▶</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {covers.length > COVERS_PREVIEW && (
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => setShowAllCovers((v) => !v)}
              aria-expanded={showAllCovers}
              aria-controls="covers-list"
              className="rounded-full border border-purple-500 px-6 py-2 font-bold text-purple-100 hover:border-green-400 hover:text-green-300"
            >
              {showAllCovers ? 'Show fewer covers' : `Show all ${covers.length} covers`}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
