// /gallery/videos — shows that have live videos (newest first). Thumbnails only; no players here.
import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import usePageMeta from './hooks/usePageMeta';
import useShows, { formatShowDate, formatShowPlace } from './data/useShows.js';
import { ShowsHero, MediaCard, EmptyState } from './components/ShowMedia.jsx';
import { showCardImage, showCardAlt, showVideos, BTN_PRIMARY } from './components/showMedia.js';

const HERO = '/tryvids.webp';

export default function VideoGallery() {
  const { past } = useShows();
  const collections = useMemo(
    () => past.map((show) => ({ show, count: showVideos(show).length })).filter((c) => c.count > 0),
    [past],
  );

  usePageMeta({
    title: 'Videos',
    description: 'Live videos from Vanylla Godzylla shows, grouped by show.',
    image: HERO,
    canonicalPath: '/gallery/videos',
  });

  return (
    <div className="bg-black text-white font-sans">
      <ShowsHero
        image={HERO}
        alt="Vanylla Godzylla performing live"
        title="Video Collection"
        subtitle="this is where the fun begins..."
        imageClassName="object-[50%_85%] sm:object-bottom"
      >
        <Link to="/gallery/photos" className={BTN_PRIMARY}>Browse the photos</Link>
      </ShowsHero>

      <section aria-labelledby="video-heading" className="px-6 py-16 max-w-7xl mx-auto">
        <h2
          id="video-heading"
          className="text-4xl md:text-5xl font-extrabold text-purple-200 mb-14 text-center drop-shadow-[0_0_15px_rgba(192,132,252,0.3)]"
        >
          Video Gallery
        </h2>
        {collections.length > 0 ? (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
            {collections.map(({ show, count }) => (
              <li key={show.slug}>
                <MediaCard
                  to={`/gallery/videos/${encodeURIComponent(show.slug)}`}
                  image={showCardImage(show)}
                  imageAlt={showCardAlt(show)}
                  eyebrow={formatShowDate(show)}
                  title={show.title}
                  meta={[formatShowPlace(show), `${count} video${count === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}
                />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Videos coming soon">
            <p>We&rsquo;re cutting the footage. Check back soon.</p>
          </EmptyState>
        )}
      </section>
    </div>
  );
}
