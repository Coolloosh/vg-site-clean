// Home "Shows" strip: next upcoming shows from useShows() (Google Calendar + legacy archive).
import React from 'react';
import { Link } from 'react-router-dom';
import ResponsiveImage from './media/ResponsiveImage';
import useShows, { formatShowDate, formatShowPlace, formatShowTime } from './data/useShows';

const MAX_SHOWS = 6;

/** Calendar posters may be bare filenames → prefix "/" (served from public/). */
function posterSrc(show) {
  const p = show.posterUrl || show.poster || show.hero || null;
  if (!p) return null;
  if (/^(https?:)?\/\//i.test(p) || p.startsWith('/')) return p;
  return `/${p}`;
}

function ShowCard({ show }) {
  const poster = posterSrc(show);
  const date = formatShowDate(show);
  const time = formatShowTime(show);
  const place = formatShowPlace(show);
  const venue = show.venue || show.title;
  return (
    <li className="snap-start shrink-0 w-[82%] sm:w-auto">
      <article className="group relative flex h-[26rem] flex-col justify-end overflow-hidden rounded-2xl border border-purple-800 bg-gray-900/70 shadow-[0_0_30px_rgba(128,0,128,0.3)] transition duration-300 md:hover:scale-[1.03] md:hover:shadow-purple-600">
        {poster && (
          <ResponsiveImage
            src={poster}
            alt=""
            sizes="(min-width: 1024px) 24rem, (min-width: 640px) 45vw, 82vw"
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="relative m-4 rounded-xl bg-gradient-to-t from-black via-black/85 to-black/60 p-4">
          <p className="mb-1 text-sm font-bold uppercase tracking-widest text-green-400">
            {date}{time && ` · ${time}`}
          </p>
          <h3 className="text-xl font-extrabold leading-snug tracking-wide text-white">
            <Link to={`/shows/${show.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:ring-4 focus-visible:after:ring-green-400 focus-visible:after:rounded-2xl">
              {venue}
            </Link>
          </h3>
          {place && <p className="text-purple-100">{place}</p>}
          {show.notes && <p className="mt-2 text-xs italic text-gray-300 line-clamp-2">{show.notes}</p>}
          {show.soldOut ? (
            <span className="mt-3 inline-block text-sm font-semibold text-red-400">SOLD OUT</span>
          ) : show.ticketUrl ? (
            <a
              href={show.ticketUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="relative z-10 mt-3 inline-block text-sm font-semibold text-green-400 underline hover:text-green-300"
            >
              Get tickets<span className="sr-only"> for {venue} (opens in a new tab)</span> →
            </a>
          ) : (
            <p className="mt-2 text-sm italic text-yellow-300">
              {show.ticketNote || (show.free ? 'Free show' : 'Tickets at the door')}
            </p>
          )}
        </div>
      </article>
    </li>
  );
}

export default function UpcomingShows() {
  const { upcoming, loading } = useShows();
  const shows = upcoming.slice(0, MAX_SHOWS);

  return (
    <section id="shows" aria-labelledby="home-shows-heading" className="mx-auto max-w-7xl border-t border-purple-800/40 bg-black px-6 py-20 text-white">
      <div className="mb-10 flex items-end justify-between">
        <h2 id="home-shows-heading" className="text-4xl font-extrabold uppercase tracking-wide text-purple-400">Shows</h2>
        <Link to={shows.length ? '/shows' : '/past-shows'} className="ml-4 text-sm font-semibold tracking-wide text-green-400 hover:underline">
          {shows.length ? 'All dates →' : 'Where we’ve been →'}
        </Link>
      </div>

      {shows.length > 0 ? (
        <ul className="-mx-6 flex snap-x snap-mandatory gap-6 overflow-x-auto px-6 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3 scrollbar-hide">
          {shows.map((show) => <ShowCard key={show.slug} show={show} />)}
        </ul>
      ) : loading ? (
        <p className="rounded-2xl border border-purple-800 bg-gray-950 p-8 text-center text-purple-200" role="status">
          Checking the calendar…
        </p>
      ) : (
        <div className="rounded-2xl border border-purple-800 bg-gradient-to-br from-gray-950 via-black to-gray-950 p-8 text-center shadow-[0_0_30px_rgba(128,0,128,0.25)]">
          <p className="mb-2 text-2xl font-extrabold text-green-400">No shows on the calendar right now.</p>
          <p className="mb-6 text-purple-100">The beast is resting. Get notified the minute a date drops.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/fanclub"
              className="inline-block rounded-full bg-green-500 px-6 py-3 font-bold text-black transition hover:bg-green-400"
            >
              Get notified
            </Link>
            <Link
              to="/booking"
              className="inline-block rounded-full border-2 border-purple-400 px-6 py-[10px] font-bold text-purple-100 transition hover:border-green-400 hover:text-green-300"
            >
              Book us
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
