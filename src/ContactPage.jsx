// ContactPage.jsx — general contact form (Formspree). Booking inquiries have their own page (/booking).
import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import ResponsiveImage from './media/ResponsiveImage';
import usePageMeta from './hooks/usePageMeta';

const FORMSPREE_URL = 'https://formspree.io/f/mkgjylvv';
const BAND_EMAIL = 'vanyllagodzylla@gmail.com';

const INQUIRY_TYPES = [
  { value: 'General', label: 'General / fan message' },
  { value: 'Booking', label: 'Booking a show' },
  { value: 'Press', label: 'Press / interview' },
  { value: 'Merch order', label: 'Merch order question' },
  { value: 'Other', label: 'Something else' },
];

const fieldClass =
  'w-full bg-zinc-900 text-white placeholder-gray-500 border border-purple-600 rounded-xl px-5 py-3 focus:outline-none focus:ring-2 focus:ring-green-400';
const labelClass = 'block text-left text-sm font-semibold text-purple-100 mb-1';

export default function ContactPage() {
  usePageMeta({
    title: 'Contact',
    description: 'Get in touch with Vanylla Godzylla for press, merch questions or fan messages.',
    image: '/contact3.webp',
    canonicalPath: '/contact',
  });

  const id = useId();
  const [inquiry, setInquiry] = useState(INQUIRY_TYPES[0].value);
  const [status, setStatus] = useState('idle'); // idle | loading | success | error

  const subject = inquiry === 'Booking' ? 'Booking inquiry (contact form)' : `Contact message: ${inquiry}`;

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
      console.error('Contact form failed:', err);
      setStatus('error');
    }
  };

  return (
    <div className="bg-black text-white font-sans">
      <section className="relative h-[60vh] min-h-[400px] w-full overflow-hidden">
        <ResponsiveImage
          src="/contact3.webp"
          alt=""
          sizes="100vw"
          priority
          className="absolute inset-0 w-full h-full object-cover object-top brightness-50"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/30 to-black" />
        <div className="relative z-10 flex h-full flex-col items-center justify-center px-6 text-center">
          <h1 className="text-5xl md:text-6xl font-extrabold mb-4 uppercase tracking-wide text-purple-200 drop-shadow-[0_0_40px_rgba(192,132,252,0.6)]">
            Contact Us
          </h1>
          <p className="text-purple-200 text-2xl italic tracking-wide drop-shadow-[0_0_25px_rgba(0,255,0,0.3)] animate-fade-in-slow mb-8">
            whisper into the chaos...
          </p>
          <a
            href="#contact-form"
            className="rounded-full bg-green-500 px-8 py-3 font-bold text-black shadow-[0_0_25px_rgba(34,197,94,0.45)] transition hover:bg-green-400"
          >
            Send a message
          </a>
        </div>
      </section>

      <section id="contact-form" className="px-4 sm:px-6 pt-6 pb-24 scroll-mt-24">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-4xl font-bold text-green-400 mb-4 text-center">Drop us a line</h2>
          <p className="text-purple-100 text-center text-lg mb-2">
            Press, merch questions or fan messages — we read everything.
          </p>
          <p className="text-center mb-2">
            Email: <a href={`mailto:${BAND_EMAIL}`} className="text-green-400 underline hover:text-green-300">{BAND_EMAIL}</a>
          </p>
          <p className="text-center text-sm text-gray-300 mb-10">
            Booking a show? Use the <Link to="/booking" className="text-green-400 underline hover:text-green-300">booking form</Link> so
            we get your date and venue.
          </p>

          <div aria-live="polite">
            {status === 'success' ? (
              <div className="rounded-xl border border-green-500 bg-green-950/40 p-8 text-center">
                <p className="text-2xl font-bold text-green-400 mb-2">Thanks! Your message has been sent.</p>
                <p className="text-purple-100 mb-6">We&rsquo;ll get back to you at the email you gave us.</p>
                <button
                  type="button"
                  onClick={() => setStatus('idle')}
                  className="rounded-full border border-purple-400 px-6 py-2 font-bold text-white hover:bg-purple-700/40"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <input type="hidden" name="_subject" value={subject} />
                <input type="hidden" name="source" value="contact" />

                <div>
                  <label htmlFor={`${id}-name`} className={labelClass}>Name</label>
                  <input id={`${id}-name`} type="text" name="name" required autoComplete="name" maxLength={100} className={fieldClass} />
                </div>
                <div>
                  <label htmlFor={`${id}-email`} className={labelClass}>Email</label>
                  <input id={`${id}-email`} type="email" name="email" required autoComplete="email" inputMode="email" className={fieldClass} />
                </div>
                <div>
                  <label htmlFor={`${id}-type`} className={labelClass}>What&rsquo;s it about?</label>
                  <select
                    id={`${id}-type`}
                    name="inquiry_type"
                    value={inquiry}
                    onChange={(e) => setInquiry(e.target.value)}
                    className={fieldClass}
                  >
                    {INQUIRY_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={`${id}-message`} className={labelClass}>Message</label>
                  <textarea id={`${id}-message`} name="message" rows="5" required maxLength={5000} className={`${fieldClass} resize-y`} />
                </div>

                {/* Formspree honeypot: off-screen, hidden from assistive tech, skipped by keyboard. */}
                <div aria-hidden="true" className="absolute -left-[10000px] w-px h-px overflow-hidden">
                  <label htmlFor={`${id}-gotcha`}>Leave this empty</label>
                  <input id={`${id}-gotcha`} type="text" name="_gotcha" tabIndex={-1} autoComplete="off" defaultValue="" />
                </div>

                {status === 'error' && (
                  <p role="alert" className="rounded-lg border border-red-500 bg-red-950/60 px-4 py-3 text-sm font-semibold text-red-200">
                    There was a problem sending your message. Please try again, or email us at{' '}
                    <a href={`mailto:${BAND_EMAIL}`} className="underline">{BAND_EMAIL}</a>.
                  </p>
                )}

                <div className="text-center">
                  <button
                    type="submit"
                    disabled={status === 'loading'}
                    className="bg-purple-600 text-white font-bold py-3 px-8 rounded-full shadow-md transition md:hover:bg-purple-500 md:hover:scale-105 md:hover:shadow-purple-500/40 disabled:opacity-60 disabled:cursor-wait"
                  >
                    {status === 'loading' ? 'Sending…' : 'Send Message'}
                  </button>
                </div>
                <p className="text-center text-xs text-gray-400">
                  Your message is delivered to us by Formspree. See our{' '}
                  <Link to="/privacy" className="underline hover:text-white">privacy policy</Link>.
                </p>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
