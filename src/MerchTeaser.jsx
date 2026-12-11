// Home "Merch" strip: horizontally scrolling cards (swipe on mobile, chevrons on desktop).
import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ResponsiveImage from './media/ResponsiveImage';
import { merchItems } from './merchData';

export default function MerchTeaser() {
  const scrollRef = useRef(null);

  const scroll = (dir) => {
    const el = scrollRef.current;
    if (el) el.scrollBy({ left: (dir === 'left' ? -1 : 1) * 528, behavior: 'smooth' });
  };

  return (
    <section id="merch" aria-labelledby="home-merch-heading" className="mx-auto max-w-7xl border-t border-purple-800/40 bg-black px-6 py-20">
      <div className="mb-6 flex items-center justify-between">
        <h2 id="home-merch-heading" className="text-4xl font-extrabold uppercase tracking-wide text-purple-400">Merch</h2>
        <Link to="/merch" className="ml-4 text-sm font-semibold tracking-wide text-green-400 transition hover:text-green-300">
          Shop all merch →
        </Link>
      </div>

      <div className="relative">
        <ul ref={scrollRef} className="flex snap-x snap-mandatory gap-6 overflow-x-auto scroll-smooth pb-4 scrollbar-hide">
          {merchItems.map((item) => (
            <li key={item.id} className="min-w-[240px] max-w-[240px] snap-start">
              <Link
                to={`/merch/${item.id}`}
                className="block rounded-xl border border-purple-800 bg-gray-900/70 p-4 shadow-[0_0_30px_rgba(128,0,128,0.3)] transition-transform duration-300 md:hover:scale-[1.03] md:hover:shadow-purple-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-400"
              >
                <ResponsiveImage
                  src={item.image}
                  alt={item.name}
                  sizes="208px"
                  className="mb-3 h-48 w-full rounded-lg object-cover"
                />
                <h3 className="text-lg font-extrabold tracking-wide text-white">{item.name}</h3>
                <p className="text-sm font-semibold text-green-400">${(item.price / 100).toFixed(2)}</p>
              </Link>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={() => scroll('left')}
          className="absolute left-0 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/80 p-2 text-white transition hover:text-green-400 sm:flex"
          aria-label="Scroll merch left"
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => scroll('right')}
          className="absolute right-0 top-1/2 hidden translate-x-1/2 -translate-y-1/2 rounded-full bg-black/80 p-2 text-white transition hover:text-green-400 sm:flex"
          aria-label="Scroll merch right"
        >
          <ChevronRight size={22} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
