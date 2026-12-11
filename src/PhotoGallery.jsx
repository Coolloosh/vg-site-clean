// /gallery/photos — album index. Published albums (media manifests, useAlbumIndex) first, then
// legacy show galleries (public/<FOLDER>PHOTOS) that aren't published yet. Shows without photos are hidden.
import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import usePageMeta from './hooks/usePageMeta';
import useShows, { formatShowDate, formatShowPlace } from './data/useShows.js';
import { useAlbumIndex } from './media/useAlbum.js';
import { ShowsHero, MediaCard, EmptyState } from './components/ShowMedia.jsx';
import { showHero, legacyPhotoCount, BTN_PRIMARY } from './components/showMedia.js';

const HERO = '/photos3.webp';
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function buildPhotoCollections(albumIndex, shows) {
  const albums = Array.isArray(albumIndex?.albums) ? albumIndex.albums.filter((a) => a && a.slug && a.count !== 0) : [];
  const albumSlugs = new Set(albums.map((a) => a.slug));
  const fromAlbums = albums.map((a) => ({
    key: `album:${a.slug}`,
    to: `/gallery/photos/${encodeURIComponent(a.slug)}`,
    title: a.title || a.slug,
    day: a.date ? String(a.date).slice(0, 10) : '',
    date: a.date ? formatShowDate({ date: String(a.date).slice(0, 10), allDay: true }) : '',
    meta: [a.count ? plural(a.count, 'photo') : null, a.credit ? `Photos: ${a.credit}` : null].filter(Boolean).join(' · '),
    photo: a.cover && a.cover.src ? a.cover : null,
    image: null,
    alt: a.cover?.alt || `Vanylla Godzylla live — ${a.title || a.slug}`,
  }));
  const fromShows = (shows || [])
    .filter((s) => legacyPhotoCount(s) > 0 && !albumSlugs.has(s.slug) && !(s.album && albumSlugs.has(s.album)))
    .map((s) => ({
      key: `show:${s.slug}`,
      to: `/gallery/photos/${encodeURIComponent(s.slug)}`,
      title: s.title,
      day: String(s.date || '').slice(0, 10),
      date: formatShowDate(s),
      meta: [formatShowPlace(s), plural(legacyPhotoCount(s), 'photo')].filter(Boolean).join(' · '),
      photo: null,
      image: showHero(s),
      alt: `Vanylla Godzylla live — ${s.title}`,
    }));
  return [...fromAlbums, ...fromShows].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
}

export default function PhotoGallery() {
  const { past } = useShows();
  const { data: albumIndex, loading } = useAlbumIndex();
  const collections = useMemo(() => buildPhotoCollections(albumIndex, past), [albumIndex, past]);

  usePageMeta({
    title: 'Photos',
    description: 'Live photo galleries from Vanylla Godzylla shows.',
    image: HERO,
    canonicalPath: '/gallery/photos',
  });

  return (
    <div className="bg-black text-white font-sans">
      <ShowsHero
        image={HERO}
        alt="Vanylla Godzylla live on stage"
        title="Vanylla Photos"
        subtitle="how pretty..."
        imageClassName="object-[65%_center] sm:object-center"
      >
        <Link to="/gallery/videos" className={BTN_PRIMARY}>Watch the videos</Link>
      </ShowsHero>

      <section aria-labelledby="albums-heading" className="px-6 py-16 max-w-7xl mx-auto">
        <h2
          id="albums-heading"
          className="text-4xl md:text-5xl font-extrabold text-purple-200 mb-14 text-center drop-shadow-[0_0_15px_rgba(192,132,252,0.3)]"
        >
          Photo Gallery
        </h2>
        {collections.length > 0 ? (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
            {collections.map((c) => (
              <li key={c.key}>
                <MediaCard to={c.to} photo={c.photo} image={c.image} imageAlt={c.alt} eyebrow={c.date} title={c.title} meta={c.meta || null} />
              </li>
            ))}
          </ul>
        ) : loading ? (
          <p className="text-center text-lg text-purple-200" role="status">Loading albums…</p>
        ) : (
          <EmptyState title="Photos coming soon">
            <p>We&rsquo;re sorting through the shots. Check back soon.</p>
          </EmptyState>
        )}
      </section>
    </div>
  );
}
