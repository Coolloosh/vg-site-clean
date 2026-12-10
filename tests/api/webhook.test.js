import crypto from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRes, createStreamReq, jsonResponse } from './_helpers.js';

const stripeFns = vi.hoisted(() => ({
  constructEvent: vi.fn(),
  retrieve: vi.fn(),
  listLineItems: vi.fn(),
}));

vi.mock('stripe', () => ({
  default: class StripeMock {
    constructor() {
      this.webhooks = { constructEvent: stripeFns.constructEvent };
      this.checkout = {
        sessions: { retrieve: stripeFns.retrieve, listLineItems: stripeFns.listLineItems },
      };
    }
  },
}));

const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const PRIVATE_KEY_PEM = privateKey.export({ type: 'pkcs8', format: 'pem' }).replace(/\n/g, '\\n');

const SESSION_ID = 'cs_test_abc123';

const session = {
  id: SESSION_ID,
  payment_intent: 'pi_123',
  payment_status: 'paid',
  metadata: { pickup: 'false' },
  created: 1765000000,
  customer_details: { name: 'Test Fan', email: 'fan@example.com', phone: '' },
  shipping_details: { name: 'Test Fan', address: { line1: '1 Main St', city: 'Newark', state: 'DE', postal_code: '19711', country: 'US' } },
  amount_subtotal: 5000,
  amount_total: 5500,
  total_details: { amount_shipping: 500 },
  currency: 'usd',
};

const lineItems = {
  data: [
    {
      description: 'Ice Cream Tee',
      quantity: 2,
      amount_total: 5000,
      price: { unit_amount: 2500, product: { metadata: { size: 'L', color: 'Pink' } } },
    },
  ],
};

/** fetch router: records calls; sheet lookup returns `sheetSessions`. */
function installFetch({ sheetSessions = [], appendStatus = 200, resendStatus = 200 } = {}) {
  const calls = { token: 0, lookup: 0, append: [], email: [] };
  const fetchMock = vi.fn(async (input, init = {}) => {
    const url = String(input);
    if (url.startsWith('https://oauth2.googleapis.com/token')) {
      calls.token += 1;
      return jsonResponse({ access_token: 'ya29.test' });
    }
    if (url.includes('sheets.googleapis.com') && url.includes(':append')) {
      calls.append.push(JSON.parse(init.body));
      return appendStatus === 200 ? jsonResponse({}) : new Response('sheet broke', { status: appendStatus });
    }
    if (url.includes('sheets.googleapis.com')) {
      calls.lookup += 1;
      return jsonResponse({ values: [['Session ID', ...sheetSessions]] });
    }
    if (url.startsWith('https://api.resend.com/emails')) {
      calls.email.push(JSON.parse(init.body));
      return resendStatus === 200 ? jsonResponse({ id: 'email_1' }) : new Response('nope', { status: resendStatus });
    }
    throw new Error(`unexpected fetch ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return calls;
}

async function loadHandler() {
  vi.resetModules();
  return (await import('../../api/stripe-webhook.js')).default;
}

async function deliver(handler, eventId = 'evt_1') {
  stripeFns.constructEvent.mockReturnValue({
    id: eventId,
    type: 'checkout.session.completed',
    data: { object: { id: SESSION_ID } },
  });
  const res = createRes();
  await handler(createStreamReq('{"raw":true}', { 'stripe-signature': 't=1,v1=abc' }), res);
  return res;
}

describe('POST /api/stripe-webhook', () => {
  beforeEach(() => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_dummy');
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec_dummy');
    vi.stubEnv('GOOGLE_SHEETS_CLIENT_EMAIL', 'svc@example.iam.gserviceaccount.com');
    vi.stubEnv('GOOGLE_SHEETS_PRIVATE_KEY', PRIVATE_KEY_PEM);
    vi.stubEnv('GOOGLE_SHEETS_SPREADSHEET_ID', 'sheet123');
    vi.stubEnv('GOOGLE_SHEETS_ORDERS_RANGE', '');
    vi.stubEnv('RESEND_API_KEY', 're_dummy');
    vi.stubEnv('ORDER_EMAIL_FROM', 'orders@example.com');
    stripeFns.constructEvent.mockReset();
    stripeFns.retrieve.mockReset().mockResolvedValue(session);
    stripeFns.listLineItems.mockReset().mockResolvedValue(lineItems);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('verifies the signature against the exact raw body', async () => {
    installFetch();
    const handler = await loadHandler();
    await deliver(handler);
    const [raw, sig, secret] = stripeFns.constructEvent.mock.calls[0];
    expect(Buffer.isBuffer(raw)).toBe(true);
    expect(raw.toString()).toBe('{"raw":true}');
    expect(sig).toBe('t=1,v1=abc');
    expect(secret).toBe('whsec_dummy');
  });

  it('rejects a bad signature with 400 and does nothing else', async () => {
    const calls = installFetch();
    const handler = await loadHandler();
    stripeFns.constructEvent.mockImplementation(() => {
      throw new Error('No signatures found');
    });
    const res = createRes();
    await handler(createStreamReq('{}', { 'stripe-signature': 'bad' }), res);
    expect(res.statusCode).toBe(400);
    expect(calls.append).toHaveLength(0);
    expect(stripeFns.retrieve).not.toHaveBeenCalled();
  });

  it('records a new order once, with size/color in the sheet row and email', async () => {
    const calls = installFetch();
    const handler = await loadHandler();
    const res = await deliver(handler);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ received: true, sheet: 'ok', email: 'ok' });
    expect(calls.lookup).toBe(1);
    expect(calls.append).toHaveLength(1);
    const row = calls.append[0].values[0];
    expect(row[1]).toBe(SESSION_ID);
    expect(row[9]).toBe('2x Ice Cream Tee (L/Pink)');
    expect(calls.email).toHaveLength(1);
    expect(calls.email[0].text).toContain('2x Ice Cream Tee (Size: L | Color: Pink)');
  });

  it('a duplicate delivery to the same warm instance appends only once', async () => {
    const calls = installFetch();
    const handler = await loadHandler();
    await deliver(handler, 'evt_1');
    const second = await deliver(handler, 'evt_1_retry');
    expect(second.statusCode).toBe(200);
    expect(second.body.duplicate).toBe(true);
    expect(calls.append).toHaveLength(1);
    expect(calls.email).toHaveLength(1);
  });

  it('a duplicate delivery to a cold instance is caught by the sheet lookup', async () => {
    const calls = installFetch({ sheetSessions: ['cs_other', SESSION_ID] });
    const handler = await loadHandler();
    const res = await deliver(handler);
    expect(res.statusCode).toBe(200);
    expect(res.body.duplicate).toBe(true);
    expect(calls.append).toHaveLength(0);
    expect(calls.email).toHaveLength(0);
  });

  it('still sends the email (with a warning) when the Sheets append fails', async () => {
    const calls = installFetch({ appendStatus: 500 });
    const handler = await loadHandler();
    const res = await deliver(handler);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ received: true, sheet: 'failed', email: 'ok' });
    expect(calls.email).toHaveLength(1);
    expect(calls.email[0].text).toMatch(/could NOT be written to the Orders sheet/);
    expect(JSON.stringify(res.body)).not.toMatch(/sheet broke/);
  });

  it('still sends the email when Sheets is not configured at all', async () => {
    vi.stubEnv('GOOGLE_SHEETS_PRIVATE_KEY', '');
    const calls = installFetch();
    const handler = await loadHandler();
    const res = await deliver(handler);
    expect(res.statusCode).toBe(200);
    expect(res.body.sheet).toBe('failed');
    expect(calls.email).toHaveLength(1);
  });

  it('still records the sheet row when the email fails, and answers 200', async () => {
    const calls = installFetch({ resendStatus: 500 });
    const handler = await loadHandler();
    const res = await deliver(handler);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ received: true, sheet: 'ok', email: 'failed' });
    expect(calls.append).toHaveLength(1);
  });

  it('returns 500 (Stripe retries) only if the order cannot be loaded before any side effect', async () => {
    const calls = installFetch();
    const handler = await loadHandler();
    stripeFns.retrieve.mockRejectedValueOnce(new Error('Stripe down'));
    const res = await deliver(handler);
    expect(res.statusCode).toBe(500);
    expect(calls.append).toHaveLength(0);
    expect(calls.email).toHaveLength(0);
  });

  it('ignores other event types', async () => {
    installFetch();
    const handler = await loadHandler();
    stripeFns.constructEvent.mockReturnValue({ id: 'evt_x', type: 'charge.refunded', data: { object: {} } });
    const res = createRes();
    await handler(createStreamReq('{}', { 'stripe-signature': 's' }), res);
    expect(res.statusCode).toBe(200);
    expect(res.body.ignored).toBe('charge.refunded');
  });
});
