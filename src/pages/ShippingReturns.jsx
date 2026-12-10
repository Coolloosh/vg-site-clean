import React from 'react';
import { Link } from 'react-router-dom';
import usePageMeta from '../hooks/usePageMeta';

// Facts below come from the checkout code (api/create-checkout-session.js): US-only shipping,
// one $5.00 flat "Standard Shipping" rate, 3–5 business-day estimate.
// Anything in [[OWNER: …]] must be decided/confirmed by the band before launch.
const LAST_UPDATED = '[[OWNER: date you publish this policy]]';

function Section({ title, children }) {
  return (
    <section className="mb-10">
      <h2 className="text-2xl font-extrabold text-green-400 mb-3">{title}</h2>
      <div className="space-y-3 text-gray-200 leading-relaxed">{children}</div>
    </section>
  );
}

export default function ShippingReturns() {
  usePageMeta({
    title: 'Shipping & returns',
    description: 'Vanylla Godzylla merch ships to the US for a $5 flat rate. Delivery estimates, returns and how to reach us.',
    canonicalPath: '/shipping-returns',
  });

  return (
    <article className="max-w-3xl mx-auto px-6 pt-40 pb-20 text-white">
      <h1 className="text-4xl md:text-5xl font-extrabold text-purple-400 mb-2">Shipping &amp; returns</h1>
      <p className="text-sm text-gray-400 mb-10">Last updated: {LAST_UPDATED}</p>

      <Section title="Shipping">
        <ul className="list-disc pl-6 space-y-2">
          <li>
            <strong>Where:</strong> we currently ship to addresses in the United States only.
          </li>
          <li>
            <strong>Cost:</strong> $5.00 flat-rate standard shipping per order, shown at checkout before you pay.
          </li>
          <li>
            <strong>Delivery estimate:</strong> about 3&ndash;5 business days once your order ships. Orders ship within{' '}
            [[OWNER: handling time, e.g. &ldquo;5 business days&rdquo;]] of purchase.
          </li>
          <li>
            <strong>Carrier and tracking:</strong> [[OWNER: carrier used and whether tracking numbers are emailed]].
          </li>
          <li>
            <strong>Pickup at shows:</strong> in-person purchases at a show use pickup checkout, so no shipping is
            charged.
          </li>
        </ul>
      </Section>

      <Section title="Returns and exchanges">
        <ul className="list-disc pl-6 space-y-2">
          <li>
            <strong>Return window:</strong> [[OWNER: e.g. &ldquo;within 30 days of delivery&rdquo;]] for unworn,
            unwashed items in their original condition.
          </li>
          <li>
            <strong>Wrong size?</strong> [[OWNER: exchange policy, e.g. &ldquo;we&rsquo;ll swap it for another size
            while stock lasts&rdquo;]].
          </li>
          <li>
            <strong>Return shipping:</strong> [[OWNER: who pays return shipping]].
          </li>
          <li>
            <strong>Refunds:</strong> approved refunds go back to your original payment method through Stripe.
            [[OWNER: whether the original $5 shipping is refunded]].
          </li>
          <li>
            <strong>Final sale items:</strong> [[OWNER: list any, or delete this line]].
          </li>
        </ul>
      </Section>

      <Section title="Damaged, wrong or missing items">
        <p>
          If something arrives damaged or isn&rsquo;t what you ordered, email us within [[OWNER: number of days]] days of
          delivery with your order details and a photo, and we&rsquo;ll make it right with a replacement or refund.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          Email <strong>[[OWNER: merch/order contact email]]</strong> or use our{' '}
          <Link to="/contact" className="text-green-400 underline">contact page</Link>. Please include the name and email
          used at checkout. Sold by [[OWNER: legal name of the band&rsquo;s business]].
        </p>
        <p>
          See also our <Link to="/privacy" className="text-green-400 underline">privacy policy</Link>.
        </p>
      </Section>
    </article>
  );
}
