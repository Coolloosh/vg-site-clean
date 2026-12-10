// api/create-checkout-session.js
// Contract (audit/09 §1): body {cartItems, pickup, pickupCode?}. Only item.id,
// item.size, item.color and item.quantity are trusted; name/price/image come
// from the server-side catalog (src/merchData.js).
import Stripe from 'stripe';
import { getJsonBody, getSiteUrl } from './_lib/http.js';
import { SHIPPING_FLAT_CENTS } from './_lib/catalog.js';
import {
  CheckoutValidationError,
  buildLineItems,
  isValidPickupCode,
  validateCart,
} from './_lib/checkout.js';

let stripeClient;
function getStripe() {
  if (!stripeClient) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: '2023-08-16',
    });
  }
  return stripeClient;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  res.setHeader('Cache-Control', 'no-store');

  const body = getJsonBody(req);
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ error: 'Invalid request.', code: 'invalid_body' });
  }

  let lines;
  try {
    lines = validateCart(body.cartItems);
  } catch (err) {
    if (err instanceof CheckoutValidationError) {
      return res.status(400).json({ error: err.message, code: err.code });
    }
    throw err;
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    console.error('create-checkout-session: STRIPE_SECRET_KEY is not configured.');
    return res.status(500).json({ error: 'Checkout is temporarily unavailable. Please try again later.' });
  }

  const siteUrl = getSiteUrl();
  const pickupRequested = body.pickup === true || body.pickup === 'true';
  const pickup = pickupRequested && isValidPickupCode(body.pickupCode, process.env.PICKUP_CODE);
  if (pickupRequested && !pickup) {
    console.warn('create-checkout-session: pickup requested without a valid pickup code; collecting shipping.');
  }

  const sessionConfig = {
    payment_method_types: ['card'],
    mode: 'payment',
    line_items: buildLineItems(lines, siteUrl),
    success_url: `${siteUrl}/success`,
    cancel_url: `${siteUrl}/cancel`,
    metadata: {
      pickup: pickup ? 'true' : 'false',
    },
  };

  if (!pickup) {
    sessionConfig.shipping_address_collection = {
      allowed_countries: ['US'],
    };
    sessionConfig.shipping_options = [
      {
        shipping_rate_data: {
          type: 'fixed_amount',
          fixed_amount: { amount: SHIPPING_FLAT_CENTS, currency: 'usd' },
          display_name: 'Standard Shipping',
          delivery_estimate: {
            minimum: { unit: 'business_day', value: 3 },
            maximum: { unit: 'business_day', value: 5 },
          },
        },
      },
    ];
  }

  try {
    const session = await getStripe().checkout.sessions.create(sessionConfig);
    return res.status(200).json({ url: session.url });
  } catch (err) {
    console.error('Stripe error:', err?.type || '', err?.message || err);
    return res.status(502).json({ error: 'Could not start checkout. Please try again in a moment.' });
  }
}
