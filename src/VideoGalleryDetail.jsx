// /gallery/videos/:slug — every video from one show, as click-to-load YouTube facades
// (no iframe is created until a visitor presses play).
import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import usePageMeta from './hooks/usePageMeta';
import useShows, { formatShowDate, formatShowPlace } from './data/useShows.js';
import YouTubeFacade from './components/YouTubeFacade.jsx';
import { ShowsHero, EmptyState } from './components/ShowMedia.jsx';
import { showHero, showPath, showVideos, BTN_PRIMARY, BTN_SECONDARY } from './components/showMedia.js';

const PAGE = 8;

export default function VideoGalleryDetail() {
  const { slug } = useParams();
  const { bySlug, loading } = useShows();
  const show = bySlug(slug);
  const [count, setCount] = useState(PAGE);

  const videos = show ? showVideos(show) : [];
  const title = show?.title || 'Videos';
  const date = show ? formatShowDate(show, { weekday: false, month: 'long', year: true }) : '';
  const place = show ? formatShowPlace(show) : '';

  usePageMeta(show
    ? {
      title: `${title} videos`,
      description: `Live videos of Vanylla Godzylla${title ? ` at ${title}` : ''}${date ? `, ${date}` : ''}.`,
      image: showHero(show),
      canonicalPath: `/gallery/videos/${encodeURIComponent(show.slug)}`,
    }
    : { title: loading ? 'Videos' : 'Videos not found', noindex: !loading });

  if (!show) {
    if (loading) {
      return (
        <section className="min-h-[70vh] flex items-center justify-center bg-black px-6 pt-32 text-center" role="status">
          <p className="text-xl text-purple-200">Loading videos…</p>
        </section>
      );
    }
    return (
      <section className="min-h-[80vh] flex flex-col items-center justify-center bg-black px-6 pt-40 pb-24 text-center text-white">
        <h1 className="text-4xl md:text-5xl font-extrabold text-green-400 mb-6">We can&rsquo;t find those videos.</h1>
        <p className="max-w-xl text-lg text-gray-200 mb-10">The link may be old. Browse every show&rsquo;s videos instead.</p>
        <div className="flex flex-wrap justify-center gap-4">
          <Link to="/gallery/videos" className={BTN_PRIMARY}>All videos</Link>
          <Link to="/past-shows" className={BTN_SECONDARY}>Past shows</Link>
        </div>
      </section>
    );
  }

  return (
    <div className="bg-black text-white font-sans overflow-x-hidden">
      <ShowsHero
        image={showHero(show)}
        alt={`Vanylla Godzylla live — ${title}`}
        eyebrow="Live videos"
        title={title}
        subtitle={[date, place].filter(Boolean).join(' · ')}
      >
        <Link to={showPath(show)} className={BTN_PRIMARY}>Setlist &amp; photos</Link>
      </ShowsHero>

      <section aria-label={`${title} videos`} className="max-w-6xl mx-auto px-6 py-16">
        {videos.length > 0 ? (
          <>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-8 md:gap-10">
              {videos.slice(0, count).map((id, i) => (
                <li key={id}>
                  <YouTubeFacade
                    id={id}
                    title={`${title} live, video ${i + 1}`}
                    className="rounded-xl border border-purple-700 shadow-lg"
                  />
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-col items-center gap-3">
              <p className="text-sm text-gray-300" aria-live="polite">
                Showing {Math.min(count, videos.length)} of {videos.length} videos
              </p>
              {count < videos.length && (
                <button
                  type="button"
                  onClick={() => setCount((n) => n + PAGE)}
                  className="rounded-full bg-purple-700 px-6 py-3 font-bold text-white shadow-md hover:bg-purple-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-400"
                >
                  Load more videos
                </button>
              )}
            </div>
          </>
        ) : (
          <EmptyState title="Videos coming soon">
            <p>No videos from this show yet.</p>
          </EmptyState>
        )}
      </section>

      <nav aria-label="More videos" className="flex flex-wrap justify-center gap-4 px-6 pb-16">
        <Link to="/gallery/videos" className={BTN_SECONDARY}>← All videos</Link>
        <Link to="/past-shows" className={BTN_SECONDARY}>Past shows</Link>
      </nav>
    </div>
  );
}
