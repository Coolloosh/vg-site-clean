// /gallery/photos/:slug — one album. :slug is a show slug/alias (legacy URLs) or a published album slug.
// Paginated lazy thumbnails (24 at a time) + lightbox; captions/credits when the manifest has them.
import React from 'react';
import { useParams, Link } from 'react-router-dom';
import usePageMeta from './hooks/usePageMeta';
import useShows, { formatShowDate, formatShowPlace } from './data/useShows.js';
import { ShowsHero, PhotoGrid, EmptyState } from './components/ShowMedia.jsx';
import { showHero, showPath, useShowPhotos, BTN_PRIMARY, BTN_SECONDARY } from './components/showMedia.js';

export default function PhotoGalleryDetail() {
  const { slug } = useParams();
  const { bySlug, loading: showsLoading } = useShows();
  const show = bySlug(slug);
  // A show with a published album uses it; otherwise the URL slug may itself be an album slug.
  const albumSlug = show?.album || (show ? null : String(slug || '').toLowerCase());
  const { items, loading, album, source } = useShowPhotos(show, albumSlug);

  const title = show?.title || album?.title || 'Photos';
  const date = show
    ? formatShowDate(show, { weekday: false, month: 'long', year: true })
    : album?.date ? formatShowDate({ date: String(album.date).slice(0, 10), allDay: true }, { weekday: false, month: 'long', year: true }) : '';
  const place = show ? formatShowPlace(show) : '';
  const heroPhoto = show ? showHero(show) : '/photos3.webp';
  const found = items.length > 0 || Boolean(show);
  const pending = !found && (loading || showsLoading);

  usePageMeta(found
    ? {
      title: `${title} photos`,
      description: `Live photos of Vanylla Godzylla${title ? ` at ${title}` : ''}${date ? `, ${date}` : ''}.`,
      image: show ? heroPhoto : undefined,
      canonicalPath: `/gallery/photos/${encodeURIComponent(show?.slug || slug)}`,
    }
    : { title: pending ? 'Photos' : 'Album not found', noindex: !pending });

  if (pending) {
    return (
      <section className="min-h-[70vh] flex items-center justify-center bg-black px-6 pt-32 text-center" role="status">
        <p className="text-xl text-purple-200">Loading photos…</p>
      </section>
    );
  }

  if (!found) {
    return (
      <section className="min-h-[80vh] flex flex-col items-center justify-center bg-black px-6 pt-40 pb-24 text-center text-white">
        <h1 className="text-4xl md:text-5xl font-extrabold text-green-400 mb-6">We can&rsquo;t find that album.</h1>
        <p className="max-w-xl text-lg text-gray-200 mb-10">It may have moved. Browse every gallery instead.</p>
        <div className="flex flex-wrap justify-center gap-4">
          <Link to="/gallery/photos" className={BTN_PRIMARY}>All photo galleries</Link>
          <Link to="/past-shows" className={BTN_SECONDARY}>Past shows</Link>
        </div>
      </section>
    );
  }

  const credit = album?.credit || null;

  return (
    <div className="bg-black text-white font-sans overflow-x-hidden">
      <ShowsHero
        image={heroPhoto}
        alt={`Vanylla Godzylla live — ${title}`}
        eyebrow="Photo gallery"
        title={title}
        subtitle={[date, place].filter(Boolean).join(' · ')}
      >
        {show && <Link to={showPath(show)} className={BTN_PRIMARY}>Setlist &amp; videos</Link>}
      </ShowsHero>

      <section aria-label={`${title} photos`} className="max-w-6xl mx-auto px-6 py-16">
        {credit && <p className="mb-6 text-center text-sm text-gray-300">Photos: {credit}</p>}
        {items.length > 0 ? (
          <PhotoGrid key={source} items={items} label={`${title} photos`} />
        ) : (
          <EmptyState title="Photos coming soon">
            <p>We haven&rsquo;t posted photos from this show yet.</p>
          </EmptyState>
        )}
      </section>

      <nav aria-label="More galleries" className="flex flex-wrap justify-center gap-4 px-6 pb-16">
        <Link to="/gallery/photos" className={BTN_SECONDARY}>← All photo galleries</Link>
        <Link to="/gallery/videos" className={BTN_SECONDARY}>Videos</Link>
      </nav>
    </div>
  );
}
