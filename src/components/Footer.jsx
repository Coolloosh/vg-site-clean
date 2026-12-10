import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import SocialLinks from './SocialLinks';
import { COVERS_URL, SITE_NAME } from '../config/social';

const MESSAGES = {
  success: 'Almost there! Check your inbox and confirm to join the list.',
  400: 'That email address doesn’t look right. Mind checking it?',
  429: 'Whoa, too many tries. Give it a minute and try again.',
  error: 'We couldn’t sign you up just now. Please try again in a bit.',
};

export function FooterSignup({ source = 'footer' }) {
  const id = useId();
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState(''); // honeypot: humans never see or fill this
  const [status, setStatus] = useState('idle'); // idle | loading | success | error
  const [message, setMessage] = useState('');

  const onSubmit = async (e) => {
    e.preventDefault();
    if (status === 'loading') return;
    setStatus('loading');
    setMessage('');
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), source, company }),
      });
      if (res.ok) {
        setStatus('success');
        setMessage(MESSAGES.success);
        setEmail('');
        return;
      }
      setStatus('error');
      setMessage(MESSAGES[res.status] || MESSAGES.error);
    } catch {
      setStatus('error');
      setMessage(MESSAGES.error);
    }
  };

  return (
    <form onSubmit={onSubmit} className="w-full max-w-md">
      <label htmlFor={`${id}-email`} className="block text-lg font-extrabold uppercase tracking-widest text-green-400 mb-1">
        Join the fan list
      </label>
      <p id={`${id}-hint`} className="text-sm text-gray-400 mb-3">
        New music, show dates and the occasional merch drop. Email only.
      </p>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          id={`${id}-email`}
          type="email"
          name="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-describedby={`${id}-hint ${id}-status`}
          className="flex-1 min-w-0 rounded-full bg-gray-900 border border-purple-700 px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-green-400"
        />
        <button
          type="submit"
          disabled={status === 'loading'}
          className="rounded-full bg-green-500 hover:bg-green-400 disabled:opacity-60 disabled:cursor-wait text-black font-bold px-6 py-2.5"
        >
          {status === 'loading' ? 'Signing up…' : 'Sign up'}
        </button>
      </div>
      {/* Honeypot (spam trap). Off-screen rather than display:none so naive bots still fill it. */}
      <div aria-hidden="true" className="absolute -left-[10000px] w-px h-px overflow-hidden">
        <label htmlFor={`${id}-company`}>Company</label>
        <input
          id={`${id}-company`}
          type="text"
          name="company"
          tabIndex={-1}
          autoComplete="off"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
      </div>
      <p
        id={`${id}-status`}
        role={status === 'error' ? 'alert' : 'status'}
        aria-live="polite"
        className={`mt-2 text-sm min-h-[1.25rem] ${status === 'error' ? 'text-red-400' : 'text-green-300'}`}
      >
        {message}
      </p>
      <p className="text-xs text-gray-500">
        We’ll send a confirmation email first. Unsubscribe anytime. See our{' '}
        <Link to="/privacy" className="underline hover:text-white">privacy policy</Link>.
      </p>
    </form>
  );
}

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="relative border-t border-purple-800 bg-black text-white px-6 pt-12 pb-10">
      <div className="max-w-6xl mx-auto grid gap-10 md:grid-cols-2 md:items-start">
        <FooterSignup />
        <div className="flex flex-col gap-6 md:items-end">
          <SocialLinks
            className="flex flex-wrap items-center gap-5"
            iconClassName="w-6 h-6"
            linkClassName="text-gray-200 hover:text-green-400 transition-colors"
          />
          <nav aria-label="Footer" className="text-sm">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-gray-300 md:justify-end">
              <li><Link to="/contact" className="hover:text-green-400">Contact &amp; booking</Link></li>
              <li><Link to="/shipping-returns" className="hover:text-green-400">Shipping &amp; returns</Link></li>
              <li><Link to="/privacy" className="hover:text-green-400">Privacy</Link></li>
              <li>
                <a href={COVERS_URL} target="_blank" rel="noopener noreferrer" className="hover:text-green-400">
                  VG Covers
                </a>
              </li>
            </ul>
          </nav>
          <p className="text-xs text-gray-500">© {year} {SITE_NAME}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
