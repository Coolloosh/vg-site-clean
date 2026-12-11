import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import ResponsiveImage from './media/ResponsiveImage';
import usePageMeta from './hooks/usePageMeta';

// OWNER-VERIFY: fan-club name. This page (and the home page CTA) say "V.I.G."; other material says
// "Van Gods". Pick one name and use it everywhere.
const FAN_CLUB_NAME = 'V.I.G.';

// Messages by HTTP status from POST /api/subscribe (audit/09 §1).
const MESSAGES = {
  400: 'That email address doesn’t look right. Mind checking it?',
  429: 'Whoa, too many tries. Give it a minute and try again.',
  error: 'We couldn’t sign you up just now. Please try again in a bit.',
};

const inputClass =
  'w-full rounded-lg bg-gray-800 border border-purple-500 px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-400';

export default function FanclubSignupPage() {
  usePageMeta({
    title: 'Fan Club',
    description: `Join the Vanylla Godzylla ${FAN_CLUB_NAME} fan club: new drops, exclusive content and secret shows, straight to your inbox.`,
    image: '/fanclub1.webp',
    canonicalPath: '/fanclub',
  });

  const id = useId();
  const [form, setForm] = useState({ email: '', firstName: '', zip: '', company: '' });
  const [status, setStatus] = useState('idle'); // idle | loading | success | error
  const [error, setError] = useState('');

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === 'loading') return;
    setStatus('loading');
    setError('');
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email.trim(),
          firstName: form.firstName.trim() || undefined,
          zip: form.zip.trim() || undefined,
          source: 'fanclub',
          company: form.company, // honeypot
        }),
      });
      if (res.ok) {
        setStatus('success');
        return;
      }
      setStatus('error');
      setError(MESSAGES[res.status] || MESSAGES.error);
    } catch {
      setStatus('error');
      setError(MESSAGES.error);
    }
  };

  return (
    <div className="bg-black text-white font-sans">
      <section className="relative h-[65vh] min-h-[420px] w-full overflow-hidden">
        <ResponsiveImage
          src="/fanclub1.webp"
          alt=""
          sizes="100vw"
          priority
          className="absolute inset-0 w-full h-full object-cover object-top brightness-50"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/30 to-black" />
        <div className="relative z-10 flex h-full flex-col items-center justify-center px-6 text-center">
          <p className="text-5xl md:text-6xl font-extrabold mb-4 uppercase tracking-wide text-purple-200 drop-shadow-[0_0_40px_rgba(192,132,252,0.6)]" aria-hidden="true">
            Fanclub
          </p>
          <p className="text-purple-200 text-2xl italic tracking-wide drop-shadow-[0_0_25px_rgba(0,255,0,0.3)] animate-fade-in-slow mb-8">
            become a VIG...
          </p>
          <a
            href="#join"
            className="rounded-full bg-green-500 px-8 py-3 font-bold text-black shadow-[0_0_25px_rgba(34,197,94,0.45)] transition hover:bg-green-400"
          >
            Join the fan club
          </a>
        </div>
      </section>

      <section id="join" className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 pb-24 scroll-mt-24">
        <h1 className="text-4xl font-bold text-green-400 mb-4 text-center">Join the {FAN_CLUB_NAME} Fanclub</h1>
        <p className="text-purple-100 text-center mb-10">
          Be the first to know about new drops, exclusive content, and secret shows.
        </p>

        <div aria-live="polite">
          {status === 'success' ? (
            <div className="rounded-xl border border-green-500 bg-green-950/40 p-8 text-center">
              <p className="text-2xl font-bold text-green-400 mb-2">Check your inbox to confirm</p>
              <p className="text-purple-100">
                We just sent a confirmation email. Click the link inside and you&rsquo;re in. (Not there? Check spam or
                promotions.)
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 sm:grid-cols-2 gap-5 bg-gray-950 p-6 sm:p-8 rounded-xl border border-purple-700 shadow-xl"
            >
              <div className="sm:col-span-2">
                <label htmlFor={`${id}-email`} className="block text-sm font-semibold text-purple-100 mb-1">
                  Email <span className="text-green-400">(required)</span>
                </label>
                <input
                  id={`${id}-email`}
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  aria-describedby={error ? `${id}-error` : undefined}
                  aria-invalid={status === 'error' || undefined}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor={`${id}-first`} className="block text-sm font-semibold text-purple-100 mb-1">
                  First name <span className="text-gray-400">(optional)</span>
                </label>
                <input
                  id={`${id}-first`}
                  type="text"
                  name="firstName"
                  autoComplete="given-name"
                  maxLength={50}
                  value={form.firstName}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor={`${id}-zip`} className="block text-sm font-semibold text-purple-100 mb-1">
                  ZIP code <span className="text-gray-400">(optional)</span>
                </label>
                <input
                  id={`${id}-zip`}
                  type="text"
                  name="zip"
                  autoComplete="postal-code"
                  inputMode="numeric"
                  maxLength={10}
                  value={form.zip}
                  onChange={handleChange}
                  aria-describedby={`${id}-zip-hint`}
                  className={inputClass}
                />
                <p id={`${id}-zip-hint`} className="mt-1 text-xs text-gray-400">So we can tell you about shows near you.</p>
              </div>

              {/* Honeypot (spam trap): off-screen, hidden from assistive tech, skipped by keyboard. */}
              <div aria-hidden="true" className="absolute -left-[10000px] w-px h-px overflow-hidden">
                <label htmlFor={`${id}-company`}>Company</label>
                <input
                  id={`${id}-company`}
                  type="text"
                  name="company"
                  tabIndex={-1}
                  autoComplete="off"
                  value={form.company}
                  onChange={handleChange}
                />
              </div>

              <button
                type="submit"
                disabled={status === 'loading'}
                className="sm:col-span-2 bg-green-500 text-black font-bold py-3 rounded-full shadow-md transition hover:bg-green-400 disabled:opacity-60 disabled:cursor-wait"
              >
                {status === 'loading' ? 'Joining…' : 'Join Now'}
              </button>

              {error && (
                <p
                  id={`${id}-error`}
                  role="alert"
                  className="sm:col-span-2 rounded-lg border border-red-500 bg-red-950/60 px-4 py-2 text-center text-sm font-semibold text-red-200"
                >
                  {error}
                </p>
              )}

              <p className="sm:col-span-2 text-xs text-gray-400 text-center">
                We&rsquo;ll email you once to confirm. Unsubscribe anytime. See our{' '}
                <Link to="/privacy" className="underline hover:text-white">privacy policy</Link>.
              </p>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
