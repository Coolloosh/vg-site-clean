import React from 'react';
import { Link } from 'react-router-dom';
import ResponsiveImage from './media/ResponsiveImage';
import usePageMeta from './hooks/usePageMeta';
import { merchItems, SHIPPING_FLAT_CENTS } from './merchData';

const formatPrice = (cents) => `$${(cents / 100).toFixed(2)}`;

// Grid: 2 columns on phones, 3 from lg (max-w-6xl container → ~352 px cards).
const CARD_SIZES = '(min-width: 1152px) 352px, (min-width: 1024px) 30vw, 46vw';

export default function MerchCatalog() {
  usePageMeta({
    title: 'Merch',
    description: `Official Vanylla Godzylla tees, stickers and show posters. ${formatPrice(SHIPPING_FLAT_CENTS)} flat shipping in the US.`,
    image: '/merch6.webp',
    canonicalPath: '/merch',
  });

  return (
    <div className="bg-black text-white font-sans">
      <section className="relative h-[65vh] min-h-[420px] w-full overflow-hidden">
        <ResponsiveImage
          src="/merch6.webp"
          alt=""
          sizes="100vw"
          priority
          className="absolute inset-0 w-full h-full object-cover object-[55%_top] sm:object-top brightness-50"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/30 to-black" />
        <div className="relative z-10 flex h-full flex-col items-center justify-center text-center px-4">
          <h1 className="text-5xl md:text-6xl font-extrabold text-purple-200 drop-shadow-[0_0_40px_rgba(192,132,252,0.6)] mb-4 uppercase tracking-wide">
            Merch
          </h1>
          <p className="text-purple-200 text-2xl italic tracking-wide drop-shadow-[0_0_25px_rgba(0,255,0,0.3)] mb-8">buy...</p>
          <a
            href="#all-merch"
            className="rounded-full bg-green-500 px-8 py-3 font-bold text-black shadow-[0_0_25px_rgba(34,197,94,0.45)] transition hover:bg-green-400"
          >
            Shop now
          </a>
        </div>
      </section>

      <section id="all-merch" aria-labelledby="all-merch-heading" className="relative z-20 px-4 sm:px-6 pt-10 pb-24 scroll-mt-24">
        <h2 id="all-merch-heading" className="text-4xl font-bold text-purple-300 mb-3 text-center">All Merch</h2>
        <p className="text-center text-sm text-gray-300 mb-10">
          {formatPrice(SHIPPING_FLAT_CENTS)} flat shipping (US) · local pickup available at shows ·{' '}
          <Link to="/shipping-returns" className="underline hover:text-green-400">Shipping &amp; returns</Link>
        </p>
        <ul className="max-w-6xl mx-auto grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-8 lg:gap-10">
          {merchItems.map((item) => (
            <li key={item.id} className="group transform transition-transform md:hover:scale-[1.03]">
              <Link
                to={`/merch/${item.id}`}
                className="block rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-green-400"
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-purple-700 bg-gray-900 shadow-md md:group-hover:shadow-purple-500">
                  <ResponsiveImage
                    src={item.image}
                    alt={item.name}
                    sizes={CARD_SIZES}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 md:group-hover:scale-105"
                  />
                  {item.badge && (
                    <span className="absolute top-3 left-3 bg-purple-800 text-white text-xs font-bold px-3 py-1 rounded-full shadow">
                      {item.badge}
                    </span>
                  )}
                </div>
                <div className="mt-3 sm:mt-4 text-center">
                  <h3 className="text-base sm:text-xl font-semibold text-white transition md:group-hover:text-green-400">{item.name}</h3>
                  <p className="text-green-400 font-semibold text-sm mt-1">{formatPrice(item.price)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
