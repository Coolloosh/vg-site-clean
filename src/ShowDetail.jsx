// /shows/:slug — every show (Google Calendar or the legacy archive), resolved by slug or alias
// (e.g. /shows/Swim-House-5-10 → swim, /shows/deer-park-3-7 → dp-3-7). Replaces the 21 per-show components.
import React from 'react';
import { useParams, Link } from 'react-router-dom';
import usePageMeta from './hooks/usePageMeta';
import useShows, { formatShowDate, formatShowPlace } from './data/useShows.js';
import ShowDetailPage from './components/ShowDetailPage.jsx';
import { showPoster, showHero, showVideos, legacyPhotoCount, BTN_PRIMARY, BTN_SECONDARY } from './components/showMedia.js';

function describe(show, isUpcoming) {
  const date = formatShowDate(show, { weekday: false, month: 'long', year: true });
  const place = formatShowPlace(show);
  const where = [show.venue || show.title, place].filter(Boolean).join(', ');
  const extras = [];
  if (show.setlist?.length) extras.push('the setlist');
  if (legacyPhotoCount(show) || show.album) extras.push('photos');
  if (showVideos(show).length) extras.push('videos');
  const head = isUpcoming
    ? `Vanylla Godzylla live at ${where}${date ? ` on ${date}` : ''}.`
    : `Vanylla Godzylla played ${where}${date ? ` on ${date}` : ''}.`;
  if (isUpcoming) return `${head} ${show.ticketUrl ? 'Get tickets and show details.' : 'Show details and ticket info.'}`;
  return extras.length ? `${head} See ${extras.join(', ').replace(/, ([^,]*)$/, ' and $1')}.` : head;
}

export default function ShowDetail() {
  const { slug } = useParams();
  const { bySlug, upcoming, loading } = useShows();
  const show = bySlug(slug);
  const isUpcoming = Boolean(show && upcoming.includes(show));

  const shortDate = show ? formatShowDate(show, { weekday: false, month: 'short', year: true }) : '';
  usePageMeta(show
    ? {
      title: [show.title || show.venue, shortDate].filter(Boolean).join(', '),
      description: describe(show, isUpcoming),
      image: showPoster(show) || showHero(show),
      canonicalPath: `/shows/${encodeURIComponent(show.slug)}`,
    }
    : {
      title: loading ? 'Show' : 'Show not found',
      description: 'This show page could not be found. See upcoming and past Vanylla Godzylla shows.',
      noindex: !loading,
    });

  if (!show && loading) {
    return (
      <section className="min-h-[70vh] flex items-center justify-center bg-black px-6 pt-32 text-center" role="status">
        <p className="text-xl text-purple-200">Checking the calendar…</p>
      </section>
    );
  }

  if (!show) {
    return (
      <section className="min-h-[80vh] flex flex-col items-center justify-center bg-black px-6 pt-40 pb-24 text-center text-white">
        <p className="text-sm uppercase tracking-[0.3em] text-purple-300 mb-4">Show not found</p>
        <h1 className="text-4xl md:text-5xl font-extrabold text-green-400 mb-6 drop-shadow-[0_0_25px_rgba(168,85,247,0.45)]">
          We can&rsquo;t find that show.
        </h1>
        <p className="max-w-xl text-lg text-gray-200 mb-10">
          The link may be old or the date may have moved. Check what&rsquo;s coming up, or dig through the archive.
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <Link to="/shows" className={BTN_PRIMARY}>Upcoming shows</Link>
          <Link to="/past-shows" className={BTN_SECONDARY}>Past shows</Link>
        </div>
      </section>
    );
  }

  // key: reset pagination/lightbox state when navigating between shows.
  return <ShowDetailPage key={show.slug} show={show} isUpcoming={isUpcoming} />;
}
