import { describe, expect, it, vi } from 'vitest';
import { buildCheckoutRequest, sanitizeCart, sanitizeCartItem } from '../../src/CartContext.jsx';

describe('cart persistence helpers', () => {
  it('drops unknown products and refreshes display fields from the catalog', () => {
    const cart = sanitizeCart([
      { uid: 'u1', id: 'SkullShirt', name: 'tampered', price: 1, size: 'M', quantity: 2 },
      { uid: 'u2', id: 'RetiredShirt', quantity: 1 },
      'garbage',
    ]);
    expect(cart).toEqual([
      { uid: 'u1', id: 'SkullShirt', name: 'VG Skull Tee', price: 2500, image: '/SkullShirt.webp', size: 'M', color: '', quantity: 2 },
    ]);
  });

  it('clamps quantity and resolves legacy name-only items', () => {
    const line = sanitizeCartItem({ name: 'Ice Cream Tee', color: 'Pink', size: 'L', quantity: 99 });
    expect(line).toMatchObject({ id: 'IceCreamShirt', color: 'Pink', image: '/IceCreamShirt-pink.png', quantity: 10 });
    expect(line.uid).toMatch(/.+/);
    expect(sanitizeCartItem({ id: 'poster', quantity: 0 })).toBeNull();
    expect(sanitizeCartItem({ id: 'IceCreamShirt', color: 'Gold' }).color).toBe('Blue');
  });

  it('sanitizeCart tolerates non-arrays', () => {
    expect(sanitizeCart(null)).toEqual([]);
    expect(sanitizeCart({})).toEqual([]);
  });

  it('builds a checkout body with only trusted fields, plus the pickup code on pickup', () => {
    const cart = sanitizeCart([{ uid: 'u1', id: 'SkullShirt', size: 'M', quantity: 2 }]);
    expect(buildCheckoutRequest(cart)).toEqual({
      cartItems: [{ id: 'SkullShirt', size: 'M', color: '', quantity: 2 }],
      pickup: false,
    });
    vi.stubGlobal('window', { sessionStorage: { getItem: (k) => (k === 'vg_pickup_code' ? 'secret-code' : null) } });
    expect(buildCheckoutRequest(cart, { pickup: true })).toMatchObject({ pickup: true, pickupCode: 'secret-code' });
  });
});
