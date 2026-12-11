// CancelPage.jsx — Stripe checkout cancel_url (/cancel)
import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart } from 'lucide-react';
import { useCart } from './CartContext';
import ResponsiveImage from './media/ResponsiveImage';
import usePageMeta from './hooks/usePageMeta';

export default function CancelPage() {
  usePageMeta({
    title: 'Checkout canceled',
    description: 'Your checkout was canceled and you have not been charged.',
    canonicalPath: '/cancel',
    noindex: true,
  });

  const { cart } = useCart();
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="relative w-full overflow-hidden bg-black text-white">
      <ResponsiveImage
        src="/cancel2.webp"
        alt=""
        sizes="100vw"
        priority
        className="absolute inset-0 h-full w-full object-cover object-center brightness-50"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/40 to-black" />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-4 pt-32 pb-20 text-center">
        <h1 className="text-4xl sm:text-5xl font-extrabold text-purple-200 drop-shadow-[0_0_20px_rgba(192,132,252,0.6)] mb-4">
          Checkout Canceled
        </h1>
        <p className="text-lg text-purple-100 mb-3">
          Looks like you didn&rsquo;t finish your order. No worries &mdash; you haven&rsquo;t been charged.
        </p>
        {count > 0 ? (
          <p className="mb-8 flex items-center justify-center gap-2 text-green-300">
            <ShoppingCart size={18} aria-hidden="true" />
            Your cart is still saved ({count} item{count === 1 ? '' : 's'}). Open it from the cart icon at the top
            whenever you&rsquo;re ready.
          </p>
        ) : (
          <p className="mb-8 text-gray-300">The shop is open whenever you&rsquo;re ready.</p>
        )}
        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            to="/merch"
            className="inline-block rounded-full bg-green-500 px-7 py-3 font-bold text-black transition hover:bg-green-400"
          >
            Back to the shop
          </Link>
          <Link
            to="/contact"
            className="inline-block rounded-full border border-purple-400 px-7 py-3 font-bold text-white backdrop-blur-md transition md:hover:bg-purple-700/40"
          >
            Having trouble? Contact us
          </Link>
        </div>
      </div>
    </div>
  );
}
