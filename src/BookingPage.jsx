// BookingPage.jsx — booking inquiries (Formspree, tagged "Booking inquiry").
import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import ResponsiveImage from './media/ResponsiveImage';
import usePageMeta from './hooks/usePageMeta';

const FORMSPREE_URL = 'https://formspree.io/f/mkgjylvv';
const BAND_EMAIL = 'vanyllagodzylla@gmail.com';

const fieldClass =
  'w-full bg-zinc-900 text-white placeholder-gray-500 border border-purple-600 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-400';
const labelClass = 'block text-sm font-semibold text-purple-100 mb-1';

export default function BookingPage() {
  usePageMeta({
    title: 'Booking',
    description: 'Book Vanylla Godzylla for your venue or event. Send your date, city and venue and we’ll get back to you.',
    image: '/booking3.webp',
    canonicalPath: '/booking',
  });

  const id = useId();
  const [status, setStatus] = useState('idle'); // idle | loading | success | error

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === 'loading') return;
    setStatus('loading');
    try {
      // FormData includes the _gotcha honeypot and _subject, which Formspree reads.
      const response = await fetch(FORMSPREE_URL, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new FormData(e.currentTarget),
      });
      if (!response.ok) throw new Error(`Formspree ${response.status}`);
      setStatus('success');
    } catch (err) {
      console.error('Booking form failed:', err);
      setStatus('error');
    }
  };

  return (
    <div className="bg-black text-white font-sans">
      <section className="relative h-[60vh] min-h-[400px] w-full overflow-hidden">
        <ResponsiveImage
          src="/booking3.webp"
          alt=""
          sizes="100vw"
          priority
          className="absolute inset-0 w-full h-full object-cover object-[68%_center] sm:object-center brightness-50"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/30 to-black" />
        <div className="relative z-10 flex h-full flex-col items-center justify-center px-6 text-center">
          <h1 className="text-5xl md:text-6xl font-extrabold mb-4 uppercase tracking-wide text-purple-200 drop-shadow-[0_0_40px_rgba(192,132,252,0.6)]">
            Booking
          </h1>
          <p className="text-purple-200 text-2xl italic tracking-wide drop-shadow-[0_0_25px_rgba(0,255,0,0.3)] animate-fade-in-slow mb-8">
            Supercharge your sales...
          </p>
          <a
            href="#booking-form"
            className="rounded-full bg-green-500 px-8 py-3 font-bold text-black shadow-[0_0_25px_rgba(34,197,94,0.45)] transition hover:bg-green-400"
          >
            Request a booking
          </a>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-24">
        {/* OWNER-VERIFY: the only PDFs in public/ (VGEPK.pdf, VGCEPK.pdf) are the COVERS act's press kit
            ("Cover Version of DNU BAND ONLY"), so they are no longer linked here. Add the originals EPK
            (bio, photos, press quotes, tech rider) and link it from this section when it exists. */}
        <section aria-labelledby={`${id}-epk`} className="mb-12 rounded-xl border border-purple-800 bg-gray-950 p-6">
          <h2 id={`${id}-epk`} className="text-2xl font-semibold text-green-400 mb-2">Press kit</h2>
          <p className="text-purple-100">
            Our new EPK is coming soon. Need a bio, photos or tech info now? Request one with the form below and
            we&rsquo;ll send it over.
          </p>
        </section>

        <section id="booking-form" aria-labelledby={`${id}-form-title`} className="scroll-mt-24">
          <h2 id={`${id}-form-title`} className="text-2xl font-semibold text-green-400 mb-2">Booking inquiry</h2>
          <p className="text-sm text-gray-300 mb-6">
            Prefer email? <a href={`mailto:${BAND_EMAIL}`} className="text-green-400 underline hover:text-green-300">{BAND_EMAIL}</a>
            {' '}· Not a booking? Use the <Link to="/contact" className="text-green-400 underline hover:text-green-300">contact form</Link>.
          </p>

          <div aria-live="polite">
            {status === 'success' ? (
              <div className="rounded-xl border border-green-500 bg-green-950/40 p-8 text-center">
                <p className="text-2xl font-bold text-green-400 mb-2">Thanks! Your booking inquiry has been sent.</p>
                <p className="text-purple-100 mb-6">We&rsquo;ll reply to the email you gave us.</p>
                <button
                  type="button"
                  onClick={() => setStatus('idle')}
                  className="rounded-full border border-purple-400 px-6 py-2 font-bold text-white hover:bg-purple-700/40"
                >
                  Send another inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <input type="hidden" name="_subject" value="Booking inquiry" />
                <input type="hidden" name="source" value="booking" />

                <div>
                  <label htmlFor={`${id}-name`} className={labelClass}>Name</label>
                  <input id={`${id}-name`} type="text" name="name" required autoComplete="name" maxLength={100} className={fieldClass} />
                </div>
                <div>
                  <label htmlFor={`${id}-email`} className={labelClass}>Email</label>
                  <input id={`${id}-email`} type="email" name="email" required autoComplete="email" inputMode="email" className={fieldClass} />
                </div>
                <div>
                  <label htmlFor={`${id}-venue`} className={labelClass}>Venue / event</label>
                  <input id={`${id}-venue`} type="text" name="venue" required maxLength={150} className={fieldClass} />
                </div>
                <div>
                  <label htmlFor={`${id}-date`} className={labelClass}>Date <span className="text-gray-400">(if known)</span></label>
                  <input id={`${id}-date`} type="date" name="event_date" className={`${fieldClass} [color-scheme:dark]`} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor={`${id}-city`} className={labelClass}>City</label>
                  <input id={`${id}-city`} type="text" name="city" required autoComplete="address-level2" maxLength={100} className={fieldClass} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor={`${id}-message`} className={labelClass}>Details</label>
                  <textarea
                    id={`${id}-message`}
                    name="message"
                    rows="5"
                    required
                    maxLength={5000}
                    placeholder="Set length, budget, other acts on the bill, or a request for our EPK…"
                    className={`${fieldClass} resize-y`}
                  />
                </div>

                {/* Formspree honeypot: off-screen, hidden from assistive tech, skipped by keyboard. */}
                <div aria-hidden="true" className="absolute -left-[10000px] w-px h-px overflow-hidden">
                  <label htmlFor={`${id}-gotcha`}>Leave this empty</label>
                  <input id={`${id}-gotcha`} type="text" name="_gotcha" tabIndex={-1} autoComplete="off" defaultValue="" />
                </div>

                {status === 'error' && (
                  <p role="alert" className="sm:col-span-2 rounded-lg border border-red-500 bg-red-950/60 px-4 py-3 text-sm font-semibold text-red-200">
                    There was a problem sending your inquiry. Please try again, or email us at{' '}
                    <a href={`mailto:${BAND_EMAIL}`} className="underline">{BAND_EMAIL}</a>.
                  </p>
                )}

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={status === 'loading'}
                    className="w-full sm:w-auto bg-purple-600 px-8 py-3 rounded-full font-bold transition md:hover:bg-purple-500 disabled:opacity-60 disabled:cursor-wait"
                  >
                    {status === 'loading' ? 'Sending…' : 'Send Booking Inquiry'}
                  </button>
                  <p className="mt-3 text-xs text-gray-400">
                    Delivered to us by Formspree. See our{' '}
                    <Link to="/privacy" className="underline hover:text-white">privacy policy</Link>.
                  </p>
                </div>
              </form>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
