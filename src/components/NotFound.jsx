import React from 'react';
import { Link } from 'react-router-dom';
import usePageMeta from '../hooks/usePageMeta';

const DESTINATIONS = [
  { to: '/music', label: 'Music', blurb: 'The songs are where we left them.' },
  { to: '/shows', label: 'Shows', blurb: 'Find out where we play next.' },
  { to: '/merch', label: 'Merch', blurb: 'Shirts that actually exist.' },
];

export default function NotFound() {
  usePageMeta({
    title: 'Page not found',
    description: 'This page wandered off stage. Head to the music, shows or merch instead.',
    noindex: true,
  });

  return (
    <section className="min-h-[80vh] flex flex-col items-center justify-center text-center px-6 pt-40 pb-24 bg-black text-white">
      <p className="text-sm uppercase tracking-[0.3em] text-purple-400 mb-4">Error 404 &middot; Track not found</p>
      <h1 className="text-4xl md:text-6xl font-extrabold text-green-400 mb-6 drop-shadow-[0_0_25px_rgba(168,85,247,0.45)]">
        This page stage-dived and nobody caught it.
      </h1>
      <p className="max-w-xl text-lg text-gray-300 mb-10">
        The link might be old, mistyped, or eaten by a giant lizard. Pick a direction and we&rsquo;ll get you back in the pit.
      </p>
      <ul className="grid gap-4 sm:grid-cols-3 w-full max-w-3xl mb-10">
        {DESTINATIONS.map((d) => (
          <li key={d.to}>
            <Link
              to={d.to}
              className="block h-full rounded-xl border border-purple-700 bg-purple-950/30 p-6 hover:border-green-400 hover:bg-purple-900/40 transition-colors"
            >
              <span className="block text-2xl font-extrabold uppercase tracking-widest text-white">{d.label}</span>
              <span className="mt-2 block text-sm text-purple-200">{d.blurb}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link to="/" className="text-green-400 underline underline-offset-4 hover:text-green-300">
        Or take it from the top (home)
      </Link>
    </section>
  );
}
