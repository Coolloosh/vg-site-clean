import React from 'react';
import { Link } from 'react-router-dom';
import usePageMeta from '../hooks/usePageMeta';

// Plain-English template that describes what this site's code actually does.
// Anything in [[OWNER: …]] must be filled in or confirmed by the band before launch.
// Not legal advice — have counsel review if in doubt.
const LAST_UPDATED = '[[OWNER: date you publish this policy]]';

function Section({ title, children }) {
  return (
    <section className="mb-10">
      <h2 className="text-2xl font-extrabold text-green-400 mb-3">{title}</h2>
      <div className="space-y-3 text-gray-200 leading-relaxed">{children}</div>
    </section>
  );
}

export default function Privacy() {
  usePageMeta({
    title: 'Privacy policy',
    description: 'What Vanylla Godzylla collects on this site, why, who processes it, and how to get it deleted.',
    canonicalPath: '/privacy',
  });

  return (
    <article className="max-w-3xl mx-auto px-6 pt-40 pb-20 text-white">
      <h1 className="text-4xl md:text-5xl font-extrabold text-purple-400 mb-2">Privacy policy</h1>
      <p className="text-sm text-gray-400 mb-10">Last updated: {LAST_UPDATED}</p>

      <Section title="The short version">
        <p>
          This site is run by [[OWNER: legal name of the band&rsquo;s business, e.g. &ldquo;Vanylla Godzylla LLC&rdquo;]]
          (&ldquo;we&rdquo;). We only collect what we need to send you band news, sell you merch and run a fan account.
          We don&rsquo;t sell your personal information and we don&rsquo;t use advertising trackers.
        </p>
      </Section>

      <Section title="What we collect and why">
        <ul className="list-disc pl-6 space-y-3">
          <li>
            <strong>Fan list (email newsletter).</strong> Your email address, plus anything optional you choose to add
            (first name and ZIP code on the fan-club page). Used to send
            news about releases, shows and merch. Stored with our email provider, Mailchimp (Intuit). We use double
            opt-in, so nothing is sent until you confirm, and every email has an unsubscribe link.
          </li>
          <li>
            <strong>Fan accounts (optional).</strong> If you create an account, we store your name, email address and
            sign-in details with Google Firebase, plus your email-preferences choice. Earlier versions of the sign-up
            form also asked for a phone number and mailing address; if you entered them, they are stored in your
            profile and we&rsquo;ll delete them on request. Passwords are handled by Firebase Authentication; we never
            see them. [[OWNER: confirm whether accounts are shared with the VG Covers site.]]
          </li>
          <li>
            <strong>Merch orders.</strong> Checkout is handled by Stripe. Stripe collects your payment details (we never
            see or store your card number), and your name, email, phone number (if given) and US shipping address.
            After payment we receive an order summary (name, email, phone, shipping address, items and totals). It is
            emailed to the band through our email service, Resend, and logged in a private Google Sheet so we can pack
            and ship your order.
          </li>
          <li>
            <strong>Contact and booking messages.</strong> When you use the contact or booking form, your name, email
            and message (and, for booking requests, the venue, city and date you enter) are delivered to us by
            Formspree.
          </li>
          <li>
            <strong>Site analytics.</strong> We use Vercel Web Analytics and Speed Insights to count page views and
            measure how fast pages load. They are designed to work without cookies and report aggregated data, not
            individual profiles.
          </li>
          <li>
            <strong>Things you choose to play.</strong> Videos are provided by YouTube and only load after you press
            play (we use YouTube&rsquo;s privacy-enhanced mode). Links to Spotify, Instagram, TikTok, YouTube and
            Facebook take you to those services, whose own privacy policies apply.
          </li>
        </ul>
      </Section>

      <Section title="Cookies and local storage">
        <p>
          We don&rsquo;t set advertising or cross-site tracking cookies. Your browser stores a few small items so the
          site works: your cart, whether you&rsquo;re signed in to a fan account (and, if so, Firebase&rsquo;s sign-in
          session), and a note that you&rsquo;ve already seen a pop-up. Stripe may set its own cookies on its checkout
          page to prevent fraud.
        </p>
      </Section>

      <Section title="Who we share it with">
        <p>
          Only the service providers named above (Mailchimp, Google Firebase, Stripe, Resend, Google Sheets, Formspree
          and Vercel, our hosting provider), and only so they can do their job for us. We may also disclose information
          if the law requires it. We don&rsquo;t sell or rent personal information.
        </p>
      </Section>

      <Section title="How long we keep it">
        <p>
          Fan-list data stays until you unsubscribe or ask us to delete it. Account data stays until you ask us to
          delete the account. Order records are kept [[OWNER: retention period for order records, e.g. as long as
          needed for tax and accounting]].
        </p>
      </Section>

      <Section title="Your choices and rights">
        <ul className="list-disc pl-6 space-y-2">
          <li>Unsubscribe from the fan list with the link in any email.</li>
          <li>
            Ask us for a copy of your data, or ask us to correct or delete it, by emailing{' '}
            <strong>[[OWNER: privacy contact email]]</strong>.
          </li>
          <li>
            Depending on where you live (for example California), you may have additional rights. We&rsquo;ll honor
            any valid request.
          </li>
        </ul>
      </Section>

      <Section title="Kids">
        <p>This site isn&rsquo;t aimed at children under 13, and we don&rsquo;t knowingly collect their information.</p>
      </Section>

      <Section title="Changes and contact">
        <p>
          If we change this policy we&rsquo;ll update the date above. Questions? Email{' '}
          <strong>[[OWNER: privacy contact email]]</strong> or use our <Link to="/contact" className="text-green-400 underline">contact page</Link>.
        </p>
      </Section>
    </article>
  );
}
