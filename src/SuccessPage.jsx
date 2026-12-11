// SuccessPage.jsx — Stripe checkout success_url (/success)
import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { Mail, Music } from 'lucide-react';
import { SocialIcon } from './components/SocialLinks';
import { useCart } from './CartContext';
import ResponsiveImage from './media/ResponsiveImage';
import usePageMeta from './hooks/usePageMeta';
import { useReleases } from './data/useReleases';
import { SOCIAL } from './config/social';

const cardClass =
  'flex h-full flex-col items-center gap-2 rounded-xl border border-purple-700 bg-gray-950/80 p-6 text-center transition md:hover:-translate-y-1 md:hover:border-green-400 md:hover:shadow-[0_0_25px_rgba(34,197,94,0.25)] focus:outline-none focus-visible:ring-2 focus-visible:ring-green-400';

export default function SuccessPage() {
  usePageMeta({
    title: 'Thank you for your order',
    description: 'Your Vanylla Godzylla merch order is confirmed.',
    canonicalPath: '/success',
    noindex: true,
  });

  const { clearCart } = useCart();
  const { latest } = useReleases();
  const clearedRef = useRef(false);

  // Payment succeeded: empty the (persisted) cart exactly once.
  useEffect(() => {
    if (clearedRef.current) return;
    clearedRef.current = true;
    clearCart();
  }, [clearCart]);

  useEffect(() => {
    confetti({
      particleCount: 120,
      spread: 80,
      origin: { y: 0.6 },
      colors: ['#7e22ce', '#22c55e', '#F9FAFD'],
      disableForReducedMotion: true,
    });
  }, []);

  const latestHref = latest?.spotifyUrl || '/music';
  const latestIsExternal = Boolean(latest?.spotifyUrl);

  return (
    <div className="relative w-full overflow-hidden bg-black text-white">
      <ResponsiveImage
        src="/booking2.webp"
        alt=""
        sizes="100vw"
        priority
        className="absolute inset-0 h-full w-full object-cover object-bottom brightness-50"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/50 to-black" />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center px-4 pt-32 pb-20 text-center">
        <h1 className="text-4xl sm:text-5xl font-extrabold text-green-400 drop-shadow-[0_0_15px_rgba(0,255,0,0.6)] mb-4">
          Thank You for Your Order!
        </h1>
        <p className="text-lg text-purple-100 mb-10 max-w-xl">
          We&rsquo;ve received your payment and your gear will be heading your way soon. A receipt is on its way to
          your email. Thanks for supporting Vanylla Godzylla!
        </p>

        <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-purple-200 mb-4">While you wait</h2>
        <ul className="grid w-full gap-4 sm:grid-cols-3 mb-10">
          <li>
            <Link to="/fanclub" className={cardClass}>
              <Mail size={28} aria-hidden="true" className="text-green-400" />
              <span className="font-bold">Join the email list</span>
              <span className="text-sm text-gray-300">New music, shows and merch drops first.</span>
            </Link>
          </li>
          <li>
            <a href={SOCIAL.instagram} target="_blank" rel="noopener noreferrer" className={cardClass}>
              <SocialIcon id="instagram" className="h-7 w-7 text-green-400" />
              <span className="font-bold">Follow on Instagram</span>
              <span className="text-sm text-gray-300">Show photos, clips and chaos.</span>
            </a>
          </li>
          <li>
            {latestIsExternal ? (
              <a href={latestHref} target="_blank" rel="noopener noreferrer" className={cardClass}>
                <Music size={28} aria-hidden="true" className="text-green-400" />
                <span className="font-bold">Listen to the latest release</span>
                <span className="text-sm text-gray-300">{latest.title} on Spotify</span>
              </a>
            ) : (
              <Link to="/music" className={cardClass}>
                <Music size={28} aria-hidden="true" className="text-green-400" />
                <span className="font-bold">Listen to the latest release</span>
                <span className="text-sm text-gray-300">{latest?.title || 'Stream our music'}</span>
              </Link>
            )}
          </li>
        </ul>

        <Link
          to="/merch"
          className="inline-block px-6 py-3 rounded-full border border-purple-400 text-white font-bold backdrop-blur-md transition md:hover:bg-purple-700/40 md:hover:scale-105"
        >
          Back to the shop
        </Link>
      </div>
    </div>
  );
}
