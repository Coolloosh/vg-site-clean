// /shows — upcoming shows (Google Calendar via useShows(), soonest first) with ticket CTAs.
import React from 'react';
import { Link } from 'react-router-dom';
import usePageMeta from './hooks/usePageMeta';
import useShows, { formatShowDate, formatShowTime, formatShowPlace } from './data/useShows.js';
import { ShowsHero, MediaCard, EmptyState } from './components/ShowMedia.jsx';
import { showCardImage, showCardAlt, showPath, BTN_PRIMARY, BTN_SECONDARY } from './components/showMedia.js';

const HERO = '/shows4.webp';

function TicketLine({ show }) {
  if (show.soldOut) return <p className="font-bold text-red-400">Sold out</p>;
  if (show.ticketUrl) {
    return (
      <a
        href={show.ticketUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center rounded-full bg-green-500 px-5 py-2 text-sm font-bold text-black hover:bg-green-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
      >
        Get tickets<span className="sr-only"> for {show.title} (opens in a new tab)</span> <span aria-hidden="true" className="ml-1">→</span>
      </a>
    );
  }
  const note = show.ticketNote || (show.free ? 'Free entry' : null);
  return note ? <p className="text-sm font-semibold text-yellow-300">{note}</p> : null;
}

export default function UpcomingShowsPage() {
  const { upcoming, past, loading } = useShows();
  const next = upcoming[0];

  usePageMeta({
    title: 'Upcoming Shows',
    description: 'Upcoming Vanylla Godzylla live dates, venues and tickets.',
    image: HERO,
    canonicalPath: '/shows',
  });

  let heroCta;
  if (next?.ticketUrl && !next.soldOut) {
    heroCta = (
      <a href={next.ticketUrl} target="_blank" rel="noopener noreferrer" className={BTN_PRIMARY}>
        Tickets: {next.title} <span aria-hidden="true">→</span>
      </a>
    );
  } else if (next) {
    heroCta = <a href="#dates" className={BTN_PRIMARY}>See the dates</a>;
  } else if (!loading) {
    heroCta = <Link to="/booking" className={BTN_PRIMARY}>Book us</Link>;
  }

  return (
    <div className="bg-black text-white font-sans">
      <ShowsHero
        image={HERO}
        alt="Vanylla Godzylla playing live under purple stage lights"
        title="Upcoming Shows"
        subtitle="where we're going..."
      >
        {heroCta}
      </ShowsHero>

      <section id="dates" aria-labelledby="dates-heading" className="px-6 py-16 max-w-7xl mx-auto scroll-mt-24">
        <h2 id="dates-heading" className="text-4xl font-bold text-purple-200 mb-10 text-center">
          {upcoming.length ? 'Next up' : 'On the calendar'}
        </h2>

        {upcoming.length > 0 ? (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {upcoming.map((show) => {
              const time = formatShowTime(show);
              const place = formatShowPlace(show);
              return (
                <li key={show.slug}>
                  <MediaCard
                    to={showPath(show)}
                    image={showCardImage(show)}
                    imageAlt={showCardAlt(show)}
                    eyebrow={[formatShowDate(show), time].filter(Boolean).join(' · ')}
                    title={show.title}
                    meta={[place, show.private ? 'Private show' : null, show.age21 ? '21+' : null].filter(Boolean).join(' · ') || null}
                  >
                    <TicketLine show={show} />
                  </MediaCard>
                </li>
              );
            })}
          </ul>
        ) : loading ? (
          <p className="text-center text-lg text-purple-200" role="status">Checking the calendar…</p>
        ) : (
          <EmptyState title="No shows booked right now.">
            <p>Want us at your venue, festival or party?</p>
            <div className="flex flex-wrap justify-center gap-4 pt-2">
              <Link to="/booking" className={BTN_PRIMARY}>Book us</Link>
              <Link to="/fanclub" className={BTN_SECONDARY}>Get new dates first</Link>
            </div>
            <p className="text-base text-gray-300">
              Join the V.I.G. list (or use the signup at the bottom of this page) and we&rsquo;ll email you when the next date drops.
            </p>
          </EmptyState>
        )}

        {!upcoming.length && !loading && past.length > 0 && (
          <div className="mt-20">
            <h2 className="text-3xl font-bold text-purple-200 mb-8 text-center">Where we&rsquo;ve been lately</h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {past.slice(0, 3).map((show) => (
                <li key={show.slug}>
                  <MediaCard
                    to={showPath(show)}
                    image={showCardImage(show)}
                    imageAlt={showCardAlt(show)}
                    eyebrow={formatShowDate(show)}
                    title={show.title}
                    meta={formatShowPlace(show) || null}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="text-center mt-16">
          <Link to="/past-shows" className={BTN_SECONDARY}>View past shows</Link>
        </div>
      </section>
    </div>
  );
}
