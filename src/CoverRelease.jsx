// /music/covers/:coverId — a cover song we play live (video only when a real YouTube ID exists).
import React from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHero from './PageHero';
import YouTubeFacade from './components/YouTubeFacade';
import NotFound from './components/NotFound';
import usePageMeta from './hooks/usePageMeta';
import { coverReleases } from './musicData';
import { COVERS_URL } from './config/social';
import { isYouTubeId } from './data/bandFacts';

export default function CoverRelease() {
  const { coverId } = useParams();
  const cover = coverReleases.find((c) => c.id === coverId);
  const hasVideo = isYouTubeId(cover?.youtubeId);

  usePageMeta(cover ? {
    title: `${cover.title} (${cover.originalArtist} cover)`,
    description: `Vanylla Godzylla playing "${cover.title}" by ${cover.originalArtist} live${hasVideo ? ' — watch the video' : ''}.`,
    image: hasVideo ? `https://i.ytimg.com/vi/${cover.youtubeId}/hqdefault.jpg` : '/shows4.webp',
    canonicalPath: `/music/covers/${encodeURIComponent(cover.id)}`,
  } : { title: 'Cover not found', noindex: true });

  if (!cover) return <NotFound />;

  return (
    <div className="min-h-screen bg-black pb-16 font-sans text-white">
      <PageHero
        image="/shows4.webp"
        title={cover.title}
        height="short"
        subtitle={<span className="text-xl not-italic text-purple-200">Cover · originally by {cover.originalArtist}</span>}
        gradientClass="bg-gradient-to-t from-black via-black/40 to-black/20"
        imageClass="object-center brightness-50 blur-sm scale-110"
        titleFont="font-sans font-extrabold tracking-normal normal-case"
      />

      <div className="mx-auto max-w-3xl px-4 pt-10">
        {hasVideo ? (
          <section aria-labelledby="cover-video-heading">
            <h2 id="cover-video-heading" className="mb-4 text-center text-2xl font-bold text-green-400">Live cover video</h2>
            <YouTubeFacade id={cover.youtubeId} title={`${cover.title} (${cover.originalArtist} cover) — Vanylla Godzylla live`} className="rounded-2xl border border-purple-800 shadow-xl" />
          </section>
        ) : (
          <p className="rounded-2xl border border-purple-800 bg-gray-950 p-6 text-center text-purple-100">
            No video of this one yet. Catch it live.
          </p>
        )}
        <p className="mt-8 text-center text-gray-300">
          Covers are the other side of the beast. More at{' '}
          <a href={COVERS_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-green-400 hover:underline">
            vgcovers.com<span className="sr-only"> (opens in a new tab)</span>
          </a>.
        </p>
        <div className="mt-10 text-center">
          <Link to="/music" className="inline-block text-lg font-semibold tracking-wide text-purple-300 transition hover:text-green-400 hover:underline">
            ← Back to all music
          </Link>
        </div>
      </div>
    </div>
  );
}
