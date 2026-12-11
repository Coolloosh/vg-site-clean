// One show page for every show (calendar or legacy archive). Rendered by src/ShowDetail.jsx
// for /shows/:slug. framer-motion (setlist scroll-reveal) is only loaded with this route.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, MotionConfig } from 'framer-motion';
import ResponsiveImage from '../media/ResponsiveImage.jsx';
import YouTubeFacade from './YouTubeFacade.jsx';
import { SOCIAL } from '../config/social.js';
import { formatShowDate, formatShowTime, formatShowPlace } from '../data/useShows.js';
import { ShowsHero, PhotoGrid, Lightbox, EmptyState } from './ShowMedia.jsx';
import {
  showHero, showPoster, showVideos, useShowPhotos, instagramHandle, BTN_PRIMARY, BTN_SECONDARY,
} from './showMedia.js';

const VIDEO_PAGE = 4;

function Badge({ children, tone = 'purple' }) {
  const tones = {
    purple: 'border-purple-500 text-purple-100',
    green: 'border-green-500 text-green-300',
    red: 'border-red-500 text-red-300',
  };
  return (
    <span className={`inline-block rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider ${tones[tone]}`}>
      {children}
    </span>
  );
}

function SectionTitle({ id, children }) {
  return (
    <h2 id={id} className="text-3xl md:text-4xl font-extrabold text-green-400 drop-shadow-lg mb-8 scroll-mt-24">
      {children}
    </h2>
  );
}

export default function ShowDetailPage({ show, isUpcoming = false }) {
  const [posterOpen, setPosterOpen] = useState(false);
  const [videoCount, setVideoCount] = useState(VIDEO_PAGE);
  const photos = useShowPhotos(show);
  // ShowDetail only renders this with a resolved show; guard anyway (e.g. mid-navigation renders).
  if (!show) return null;

  const title = show.title || show.venue || 'Live show';
  const date = formatShowDate(show, { weekday: 'long', month: 'long', year: true });
  const time = formatShowTime(show);
  const place = formatShowPlace(show);
  const poster = showPoster(show);
  const hero = showHero(show);
  const videos = showVideos(show);
  const setlist = Array.isArray(show.setlist) ? show.setlist : [];
  const isPrivate = Boolean(show.private);
  // F-18: never print a street address for a private/house show (the data layer also drops it).
  const address = !isPrivate && show.address ? show.address : null;
  const venueLine = show.venue && show.venue !== title ? show.venue : null;
  const hasPhotos = photos.items.length > 0;
  const longSetlist = setlist.length > 20;

  let heroCta = null;
  if (isUpcoming && show.ticketUrl && !show.soldOut) {
    heroCta = (
      <a href={show.ticketUrl} target="_blank" rel="noopener noreferrer" className={BTN_PRIMARY}>
        Get tickets <span aria-hidden="true">→</span>
      </a>
    );
  } else if (!isUpcoming && videos.length) {
    heroCta = <a href="#videos" className={BTN_PRIMARY}>Watch the videos</a>;
  } else if (!isUpcoming && hasPhotos) {
    heroCta = <a href="#photos" className={BTN_PRIMARY}>See the photos</a>;
  } else if (setlist.length) {
    heroCta = <a href="#setlist" className={BTN_PRIMARY}>See the setlist</a>;
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-black text-white font-sans overflow-x-hidden">
        <ShowsHero
          image={hero}
          alt={`Vanylla Godzylla live${title ? ` — ${title}` : ''}`}
          eyebrow={isUpcoming ? 'Upcoming show' : 'Live archive'}
          title={title}
          subtitle={[date, place].filter(Boolean).join(' · ')}
        >
          {heroCta}
        </ShowsHero>

        {/* Event info */}
        <section aria-labelledby="show-info" className="max-w-6xl mx-auto px-6 pt-16">
          <h2 id="show-info" className="sr-only">Show info</h2>
          <div className="rounded-2xl border border-purple-700 bg-gray-950/70 p-6 md:p-8 shadow-[0_0_30px_rgba(126,34,206,0.25)]">
            <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 text-lg">
              {date && (
                <div>
                  <dt className="text-sm font-bold uppercase tracking-wider text-green-400">When</dt>
                  <dd className="mt-1 text-white">{date}{time && <span className="block text-gray-300">{time}</span>}</dd>
                </div>
              )}
              <div>
                <dt className="text-sm font-bold uppercase tracking-wider text-green-400">Where</dt>
                <dd className="mt-1 text-white">
                  {venueLine && <span className="block">{venueLine}</span>}
                  {place && <span className="block text-gray-300">{place}</span>}
                  {address && <span className="block text-gray-300">{address}</span>}
                  {isPrivate && (
                    <span className="block text-gray-300">
                      Private show{isUpcoming ? ' — DM us on ' : ''}
                      {isUpcoming && (
                        <a href={SOCIAL.instagram} target="_blank" rel="noopener noreferrer" className="text-green-400 underline underline-offset-4 hover:text-green-300">Instagram</a>
                      )}
                      {isUpcoming ? ' for details.' : ''}
                    </span>
                  )}
                  {!venueLine && !place && !address && !isPrivate && <span className="block text-gray-300">Details to come</span>}
                </dd>
              </div>
              {isUpcoming && (
                <div>
                  <dt className="text-sm font-bold uppercase tracking-wider text-green-400">Tickets</dt>
                  <dd className="mt-1 text-white">
                    {show.soldOut ? (
                      <span className="font-bold text-red-400">Sold out</span>
                    ) : show.ticketUrl ? (
                      <a href={show.ticketUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-green-400 underline underline-offset-4 hover:text-green-300">
                        Get tickets<span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    ) : (
                      <span className="text-gray-200">{show.ticketNote || (show.free ? 'Free entry' : 'Ticket info coming soon')}</span>
                    )}
                  </dd>
                </div>
              )}
            </dl>
            {(show.free || show.age21 || show.soldOut) && (
              <div className="mt-6 flex flex-wrap gap-2">
                {show.free && <Badge tone="green">Free</Badge>}
                {show.age21 && <Badge>21+</Badge>}
                {show.soldOut && <Badge tone="red">Sold out</Badge>}
              </div>
            )}
            {/* Private-show notes can carry an address, so they are not shown. */}
            {show.notes && !isPrivate && <p className="mt-6 text-lg italic text-purple-100">{show.notes}</p>}
          </div>
        </section>

        {/* Poster + setlist (scroll-reveal, brand-critical) */}
        {(poster || setlist.length > 0) && (
          <section className="max-w-7xl mx-auto py-20 px-6">
            <motion.div
              initial={{ opacity: 0, y: 80 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.9 }}
              className="flex flex-col lg:flex-row gap-10 items-center justify-center"
            >
              {poster && (
                <div className="w-full lg:w-1/2 max-w-xl">
                  <button
                    type="button"
                    onClick={() => setPosterOpen(true)}
                    aria-label={`Enlarge the ${title} poster`}
                    className="block w-full rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-green-400"
                  >
                    <ResponsiveImage
                      src={poster}
                      alt={`${title} show poster`}
                      sizes="(min-width: 1024px) 45vw, 100vw"
                      className="w-full h-auto rounded-3xl shadow-2xl border-2 border-purple-700 object-contain transition-transform duration-300 md:hover:scale-105"
                    />
                  </button>
                </div>
              )}
              {setlist.length > 0 && (
                <div className={`w-full ${poster ? 'lg:w-3/5' : 'max-w-4xl'}`}>
                  <h2
                    id="setlist"
                    className={`text-4xl font-extrabold text-green-400 drop-shadow-lg mb-6 scroll-mt-24 ${longSetlist || !poster ? 'text-center' : 'text-left'}`}
                  >
                    Setlist
                  </h2>
                  <ol
                    className={`${longSetlist
                      ? 'grid grid-cols-1 sm:grid-cols-2 gap-x-12 text-center list-none'
                      : 'list-decimal list-inside text-left'} text-purple-100 text-lg leading-relaxed space-y-2`}
                  >
                    {setlist.map((song, i) => (
                      <li key={`${i}-${song}`}>{song}</li>
                    ))}
                  </ol>
                </div>
              )}
            </motion.div>
          </section>
        )}

        {posterOpen && poster && (
          <Lightbox
            items={[{ key: 'poster', src: poster, alt: `${title} show poster`, caption: '', credit: null }]}
            index={0}
            onIndex={() => {}}
            onClose={() => setPosterOpen(false)}
            label={`${title} poster`}
          />
        )}

        {/* Videos (click-to-load facades; no iframes until a visitor presses play) */}
        {videos.length > 0 && (
          <section className="max-w-6xl mx-auto px-6 pb-20" aria-labelledby="videos">
            <SectionTitle id="videos">Videos</SectionTitle>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-8">
              {videos.slice(0, videoCount).map((id, i) => (
                <li key={id}>
                  <YouTubeFacade
                    id={id}
                    title={`${title} live, video ${i + 1}`}
                    className="rounded-xl border border-purple-700 shadow-md"
                  />
                </li>
              ))}
            </ul>
            {videoCount < videos.length && (
              <div className="text-center mt-8">
                <button
                  type="button"
                  onClick={() => setVideoCount((n) => n + 6)}
                  className="rounded-full bg-purple-700 px-6 py-3 font-bold text-white shadow-md hover:bg-purple-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-400"
                >
                  More videos ({videos.length - videoCount} left)
                </button>
              </div>
            )}
          </section>
        )}

        {/* Photos (past shows only) */}
        {!isUpcoming && (
          <section className="max-w-6xl mx-auto px-6 pb-20" aria-labelledby="photos">
            <SectionTitle id="photos">Photos</SectionTitle>
            {hasPhotos ? (
              <>
                <PhotoGrid items={photos.items} label={`${title} photos`} />
                {photos.album?.credit && (
                  <p className="mt-4 text-center text-sm text-gray-300">Photos: {photos.album.credit}</p>
                )}
              </>
            ) : photos.loading ? (
              <p className="text-center text-gray-300" role="status">Loading photos…</p>
            ) : (
              <EmptyState title="Photos coming soon">
                <p>
                  Follow{' '}
                  <a href={SOCIAL.instagram} target="_blank" rel="noopener noreferrer" className="font-bold text-green-400 underline underline-offset-4 hover:text-green-300">
                    {instagramHandle()}
                  </a>{' '}
                  on Instagram for shots from this one.
                </p>
              </EmptyState>
            )}
          </section>
        )}

        <nav aria-label="More shows" className="flex flex-wrap justify-center gap-4 px-6 pb-16">
          <Link to="/past-shows" className={BTN_SECONDARY}>← Past shows</Link>
          <Link to="/shows" className={BTN_SECONDARY}>Upcoming shows</Link>
        </nav>
      </div>
    </MotionConfig>
  );
}
