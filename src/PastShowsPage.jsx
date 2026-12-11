// /past-shows — the live archive (calendar + legacy, newest first). Posters are the card art.
import React from 'react';
import { Link } from 'react-router-dom';
import usePageMeta from './hooks/usePageMeta';
import useShows, { formatShowDate, formatShowPlace } from './data/useShows.js';
import { ShowsHero, MediaCard, EmptyState } from './components/ShowMedia.jsx';
import { showCardImage, showCardAlt, showPath, showExtrasLabel, BTN_PRIMARY } from './components/showMedia.js';

const HERO = '/pastshows.webp';

export default function PastShowsPage() {
  const { past, loading } = useShows();

  usePageMeta({
    title: 'Past Shows',
    description: 'Every Vanylla Godzylla show in the archive, with setlists, photos and videos where we have them.',
    image: HERO,
    canonicalPath: '/past-shows',
  });

  return (
    <div className="bg-black text-white font-sans">
      <ShowsHero
        image={HERO}
        alt="Vanylla Godzylla on stage, lit in purple"
        title="Past Shows"
        subtitle="where we've been..."
      >
        <Link to="/shows" className={BTN_PRIMARY}>See upcoming shows</Link>
      </ShowsHero>

      <section aria-labelledby="archive-heading" className="px-6 py-16 max-w-7xl mx-auto">
        <h2
          id="archive-heading"
          className="text-4xl md:text-5xl font-extrabold text-purple-200 mb-14 text-center drop-shadow-[0_0_15px_rgba(192,132,252,0.3)]"
        >
          Shows Archive
        </h2>

        {past.length > 0 ? (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
            {past.map((show) => (
              <li key={show.slug}>
                <MediaCard
                  to={showPath(show)}
                  image={showCardImage(show)}
                  imageAlt={showCardAlt(show)}
                  eyebrow={formatShowDate(show)}
                  title={[show.title, formatShowPlace(show)].filter(Boolean).join(' — ')}
                  meta={showExtrasLabel(show) || null}
                />
              </li>
            ))}
          </ul>
        ) : loading ? (
          <p className="text-center text-lg text-purple-200" role="status">Loading the archive…</p>
        ) : (
          <EmptyState title="The archive is warming up.">
            <p>Check back after the next show.</p>
          </EmptyState>
        )}
      </section>
    </div>
  );
}
