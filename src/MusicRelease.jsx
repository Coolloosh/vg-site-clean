// /music/:releaseId — a song page (kind "track") or a release page (kind "release", e.g. the album).
import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { HeroPicture } from './PageHero';
import ResponsiveImage from './media/ResponsiveImage';
import YouTubeFacade from './components/YouTubeFacade';
import NotFound from './components/NotFound';
import useReleases from './data/useReleases';
import usePageMeta from './hooks/usePageMeta';
import { playRadio, RADIO_TRACKS } from './components/RadioPlayer';
import { formatReleaseDate, isRemoteUrl, isYouTubeId, RELEASE_TYPE_LABEL } from './data/bandFacts';

const radioSlugs = new Set(RADIO_TRACKS.map((t) => t.slug).filter(Boolean));

/** Lyrics are template literals indented in the source: trim every line, collapse 3+ blank lines. */
function cleanLyrics(text) {
  if (!text) return '';
  return String(text)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function Art({ src, alt, className, priority, sizes }) {
  if (!src) return null;
  if (isRemoteUrl(src)) {
    return (
      <img
        src={src}
        alt={alt}
        width="640"
        height="640"
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        {...(priority ? { fetchpriority: 'high' } : null)}
        className={className}
      />
    );
  }
  return <ResponsiveImage src={src} alt={alt} sizes={sizes} priority={priority} className={className} />;
}

function Hero({ image, title, subtitle, children }) {
  return (
    <section className="relative flex min-h-[52vh] w-full items-center justify-center overflow-hidden pb-12 pt-32 text-center shadow-inner">
      {image && (isRemoteUrl(image) ? (
        <img src={image} alt="" fetchpriority="high" decoding="async" className="absolute inset-0 h-full w-full object-cover brightness-50 blur-sm scale-110" />
      ) : (
        // Blurred backdrop: a ~50vw derivative is plenty.
        <HeroPicture src={image} alt="" sizes="50vw" priority className="absolute inset-0 h-full w-full object-cover brightness-50 blur-sm scale-110" />
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
      <div className="relative z-10 mx-auto max-w-3xl px-6">
        <h1 className="text-5xl md:text-6xl font-extrabold text-purple-200 drop-shadow-[0_0_30px_rgba(192,132,252,0.6)]">{title}</h1>
        {subtitle && <p className="mt-3 text-lg md:text-xl italic tracking-wide text-purple-200">{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}

const BTN_PRIMARY = 'inline-block rounded-full bg-green-500 px-6 py-3 font-bold text-black shadow-md transition hover:bg-green-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-300';
const BTN_SECONDARY = 'inline-block rounded-full border-2 border-purple-400 bg-black/40 px-6 py-[10px] font-bold text-purple-100 transition hover:border-green-400 hover:text-green-300';

function SpotifyButton({ url, title }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={BTN_PRIMARY}>
      Listen on Spotify<span className="sr-only"> — {title} (opens in a new tab)</span>
    </a>
  );
}

function BackLink() {
  return (
    <div className="mt-12 text-center">
      <Link to="/music" className="inline-block text-lg font-semibold tracking-wide text-purple-300 transition hover:text-green-400 hover:underline">
        ← Back to all music
      </Link>
    </div>
  );
}

function TrackPage({ track }) {
  const typeLabel = RELEASE_TYPE_LABEL[track.releaseType] || 'Release';
  const date = formatReleaseDate(track.releaseDate);
  const isSingle = track.releaseType === 'single' && track.releaseSlug === track.slug;
  const subtitle = isSingle
    ? `Single${date ? ` · Released ${date}` : ''}`
    : `From the ${typeLabel.toLowerCase()} ${track.releaseTitle}${date ? ` · ${date}` : ''}`;
  const lyrics = cleanLyrics(track.lyrics);
  const hasVideo = isYouTubeId(track.youtubeId);
  const art = track.cover || track.artworkUrl;

  return (
    <>
      <Hero image={art} title={track.title} subtitle={subtitle}>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <SpotifyButton url={track.spotifyUrl || track.spotifyLink} title={track.title} />
          {radioSlugs.has(track.slug) && (
            <button type="button" onClick={() => playRadio(track.slug)} className={BTN_SECONDARY}>
              ▶ Play on V.G. Radio
            </button>
          )}
          {!isSingle && track.releaseSlug && (
            <Link to={`/music/${track.releaseSlug}`} className={BTN_SECONDARY}>
              The full {typeLabel.toLowerCase()}
            </Link>
          )}
        </div>
      </Hero>

      <div className={`mx-auto grid max-w-6xl grid-cols-1 gap-12 px-4 pt-12 ${lyrics && hasVideo ? 'lg:grid-cols-2' : 'max-w-3xl'}`}>
        {track.blurb && <p className="text-lg text-purple-100 lg:col-span-full">{track.blurb}</p>}
        {lyrics && (
          <section aria-labelledby="lyrics-heading">
            <h2 id="lyrics-heading" className="mb-6 text-center text-2xl font-bold uppercase tracking-wide text-green-400 lg:text-left">Lyrics</h2>
            <div className="whitespace-pre-line rounded-2xl border border-purple-800 bg-gradient-to-br from-zinc-900 via-black to-zinc-900 p-6 text-base leading-relaxed text-purple-50 shadow-inner shadow-purple-700/30">
              {lyrics}
            </div>
          </section>
        )}
        {hasVideo && (
          <section aria-labelledby="video-heading">
            <h2 id="video-heading" className="mb-4 text-center text-2xl font-bold uppercase tracking-wide text-green-400 lg:text-left">Video</h2>
            <YouTubeFacade id={track.youtubeId} title={`${track.title} — Vanylla Godzylla`} className="rounded-2xl border border-purple-800 shadow-xl" />
          </section>
        )}
        {!lyrics && !hasVideo && (
          <p className="text-center text-purple-200">
            Lyrics and video coming soon. Until then, turn it up on Spotify.
          </p>
        )}
      </div>
      <BackLink />
    </>
  );
}

function ReleasePage({ release }) {
  const typeLabel = RELEASE_TYPE_LABEL[release.type] || 'Release';
  const date = formatReleaseDate(release.releaseDate);
  const art = release.cover || release.artworkUrl;
  const onRadio = release.tracks.some((t) => radioSlugs.has(t.slug));
  return (
    <>
      <Hero
        image={art}
        title={release.title}
        subtitle={`${typeLabel}${date ? ` · Released ${date}` : ''}${release.tracks.length > 1 ? ` · ${release.tracks.length} tracks` : ''}`}
      >
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <SpotifyButton url={release.spotifyUrl} title={release.title} />
          {onRadio && (
            <button type="button" onClick={() => playRadio()} className={BTN_SECONDARY}>▶ Play on V.G. Radio</button>
          )}
        </div>
      </Hero>
      <div className="mx-auto grid max-w-5xl gap-10 px-4 pt-12 md:grid-cols-[18rem_1fr]">
        <Art src={art} alt={`${release.title} cover art`} sizes="(min-width: 768px) 18rem, 90vw" className="aspect-square h-auto w-full max-w-sm mx-auto rounded-2xl border border-purple-800 object-cover shadow-xl" />
        <section aria-labelledby="tracklist-heading">
          <h2 id="tracklist-heading" className="mb-4 text-2xl font-bold uppercase tracking-wide text-green-400">Tracklist</h2>
          {release.blurb && <p className="mb-4 text-purple-100">{release.blurb}</p>}
          <ol className="divide-y divide-purple-900/60 border-y border-purple-900/60">
            {release.tracks.map((t, i) => (
              <li key={t.slug || i}>
                <Link to={`/music/${t.slug}`} className="flex items-center gap-4 px-2 py-3 text-gray-100 hover:bg-purple-950/60 hover:text-green-300">
                  <span className="w-6 text-right text-sm tabular-nums text-gray-400">{t.trackNumber ?? i + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{t.title}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <BackLink />
    </>
  );
}

export default function MusicRelease() {
  const { releaseId } = useParams();
  const { bySlug, loading } = useReleases();
  const item = bySlug(releaseId);

  const isTrack = item?.kind === 'track';
  const art = item ? (item.cover || item.artworkUrl) : null;
  let description;
  if (isTrack) {
    description = item.releaseType === 'single' && item.releaseSlug === item.slug
      ? `"${item.title}", a single by Vanylla Godzylla${item.releaseDate ? ` (${item.releaseDate.slice(0, 4)})` : ''}. Listen on Spotify${item.lyrics ? ', read the lyrics' : ''}.`
      : `"${item.title}" by Vanylla Godzylla, from ${item.releaseTitle}${item.releaseDate ? ` (${item.releaseDate.slice(0, 4)})` : ''}. ${item.lyrics ? 'Lyrics, ' : ''}video and streaming links.`;
  } else if (item) {
    description = `${item.title}, ${(RELEASE_TYPE_LABEL[item.type] || 'release').toLowerCase()} by Vanylla Godzylla${item.releaseDate ? ` (${item.releaseDate.slice(0, 4)})` : ''}. Tracklist, lyrics and streaming links.`;
  }
  usePageMeta(item ? {
    title: `${item.title} — Music`,
    description,
    image: art || undefined,
    canonicalPath: `/music/${item.slug || releaseId}`,
  } : { title: loading ? 'Music' : 'Song not found', noindex: !loading });

  if (!item) {
    if (loading) {
      return (
        <div className="flex min-h-[60vh] items-center justify-center bg-black pt-32 text-purple-200" role="status">
          Loading…
        </div>
      );
    }
    return <NotFound />;
  }

  return (
    <div className="min-h-screen bg-black px-0 pb-16 font-sans text-white">
      {isTrack ? <TrackPage track={item} /> : <ReleasePage release={item} />}
    </div>
  );
}
