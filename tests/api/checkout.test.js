import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createReq, createRes } from './_helpers.js';

const { createSession } = vi.hoisted(() => ({ createSession: vi.fn() }));

vi.mock('stripe', () => ({
  default: class StripeMock {
    constructor() {
      this.checkout = { sessions: { create: createSession } };
    }
  },
}));

const { default: handler } = await import('../../api/create-checkout-session.js');
const { isValidPickupCode } = await import('../../api/_lib/checkout.js');

async function post(body, headers) {
  const res = createRes();
  await handler(createReq({ body, headers }), res);
  return res;
}

const skull = { id: 'SkullShirt', size: 'M', quantity: 2 };

describe('POST /api/create-checkout-session', () => {
  beforeEach(() => {
    createSession.mockReset();
    createSession.mockResolvedValue({ url: 'https://checkout.stripe.com/c/pay/cs_test_123' });
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_dummy');
    vi.stubEnv('SITE_URL', 'https://preview.example.com/');
    vi.stubEnv('PICKUP_CODE', '');
  });

  it('ignores client-supplied price, name and image', async () => {
    const res = await post({
      cartItems: [{ ...skull, price: 1, name: 'Free stuff', image: '@evil.example/x.png' }],
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ url: 'https://checkout.stripe.com/c/pay/cs_test_123' });
    const config = createSession.mock.calls[0][0];
    const line = config.line_items[0];
    expect(line.price_data.unit_amount).toBe(2500);
    expect(line.price_data.product_data.name).toBe('VG Skull Tee');
    expect(line.price_data.product_data.images).toEqual(['https://preview.example.com/SkullShirt.webp']);
    expect(line.price_data.product_data.metadata).toEqual({ product_id: 'SkullShirt', size: 'M' });
    expect(line.quantity).toBe(2);
  });

  it('uses the per-color image and validates color', async () => {
    const res = await post({ cartItems: [{ id: 'IceCreamShirt', size: 'L', color: 'Pink', quantity: 1 }] });
    expect(res.statusCode).toBe(200);
    const product = createSession.mock.calls[0][0].line_items[0].price_data.product_data;
    expect(product.images).toEqual(['https://preview.example.com/IceCreamShirt-pink.png']);
    expect(product.description).toBe('Size: L | Color: Pink');

    const bad = await post({ cartItems: [{ id: 'IceCreamShirt', size: 'L', color: 'Gold', quantity: 1 }] });
    expect(bad.statusCode).toBe(400);
    expect(bad.body.code).toBe('invalid_color');
  });

  it('rejects unknown ids with 400', async () => {
    const res = await post({ cartItems: [{ id: 'NotARealShirt', quantity: 1 }] });
    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('unknown_item');
    expect(res.body.error).toMatch(/no longer available/);
    expect(createSession).not.toHaveBeenCalled();
  });

  it.each([0, -1, 11, 1.5, 'abc', null])('rejects quantity %s with 400', async (quantity) => {
    const res = await post({ cartItems: [{ ...skull, quantity }] });
    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('invalid_quantity');
  });

  it('rejects a bad or missing size with 400', async () => {
    const bad = await post({ cartItems: [{ ...skull, size: 'XXXL' }] });
    expect(bad.statusCode).toBe(400);
    expect(bad.body.code).toBe('invalid_size');
    const missing = await post({ cartItems: [{ id: 'OGShirt', quantity: 1 }] });
    expect(missing.statusCode).toBe(400);
    expect(missing.body.code).toBe('missing_size');
  });

  it('ignores size/color on items without options', async () => {
    const res = await post({ cartItems: [{ id: 'stickerpack', size: '<script>', color: 'x', quantity: 1 }] });
    expect(res.statusCode).toBe(200);
    const product = createSession.mock.calls[0][0].line_items[0].price_data.product_data;
    expect(product.description).toBeUndefined();
    expect(product.metadata).toEqual({ product_id: 'stickerpack' });
  });

  it('rejects empty carts and more than 20 lines', async () => {
    expect((await post({ cartItems: [] })).statusCode).toBe(400);
    expect((await post({})).statusCode).toBe(400);
    const many = Array.from({ length: 21 }, () => ({ id: 'poster', quantity: 1 }));
    const res = await post({ cartItems: many });
    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('too_many_lines');
  });

  it('builds success/cancel URLs from SITE_URL, not the Origin header', async () => {
    await post({ cartItems: [skull] }, { origin: 'https://evil.example' });
    const config = createSession.mock.calls[0][0];
    expect(config.success_url).toBe('https://preview.example.com/success');
    expect(config.cancel_url).toBe('https://preview.example.com/cancel');
  });

  it('defaults SITE_URL to the production www host', async () => {
    vi.stubEnv('SITE_URL', '');
    await post({ cartItems: [skull] });
    expect(createSession.mock.calls[0][0].success_url).toBe('https://www.vanyllagodzylla.com/success');
  });

  it('ignores pickup without PICKUP_CODE configured → shipping collected', async () => {
    await post({ cartItems: [skull], pickup: true, pickupCode: 'anything' });
    const config = createSession.mock.calls[0][0];
    expect(config.metadata.pickup).toBe('false');
    expect(config.shipping_address_collection).toEqual({ allowed_countries: ['US'] });
    expect(config.shipping_options[0].shipping_rate_data.fixed_amount.amount).toBe(500);
  });

  it('ignores pickup with a wrong or missing code', async () => {
    vi.stubEnv('PICKUP_CODE', 'godzylla-2026');
    await post({ cartItems: [skull], pickup: true, pickupCode: 'wrong' });
    await post({ cartItems: [skull], pickup: true });
    for (const [config] of createSession.mock.calls) {
      expect(config.metadata.pickup).toBe('false');
      expect(config.shipping_address_collection).toBeDefined();
    }
  });

  it('honors pickup with the matching code (no shipping)', async () => {
    vi.stubEnv('PICKUP_CODE', 'godzylla-2026');
    await post({ cartItems: [skull], pickup: true, pickupCode: ' godzylla-2026 ' });
    const config = createSession.mock.calls[0][0];
    expect(config.metadata.pickup).toBe('true');
    expect(config.shipping_address_collection).toBeUndefined();
    expect(config.shipping_options).toBeUndefined();
  });

  it('returns 405 for GET and a generic 502 when Stripe fails', async () => {
    const res = createRes();
    await handler(createReq({ method: 'GET' }), res);
    expect(res.statusCode).toBe(405);

    vi.spyOn(console, 'error').mockImplementation(() => {});
    createSession.mockRejectedValueOnce(new Error('boom sk_live_secret'));
    const failed = await post({ cartItems: [skull] });
    expect(failed.statusCode).toBe(502);
    expect(JSON.stringify(failed.body)).not.toMatch(/boom|sk_/);
  });

  it('isValidPickupCode requires a configured, matching code', () => {
    expect(isValidPickupCode('a', '')).toBe(false);
    expect(isValidPickupCode('', 'a')).toBe(false);
    expect(isValidPickupCode('abc', 'abd')).toBe(false);
    expect(isValidPickupCode('abc', 'abc')).toBe(true);
  });
});
