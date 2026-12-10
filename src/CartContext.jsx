import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { findMerchItem, findMerchItemByName, getMaxQuantity, getMerchImage } from './merchData';

const CartContext = createContext();

export const useCart = () => useContext(CartContext);

export const CART_STORAGE_KEY = 'vg_cart_v1';
export const PICKUP_CODE_STORAGE_KEY = 'vg_pickup_code';

export function newUid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Older browsers / non-secure contexts.
  return `uid-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function clampQuantity(quantity, item) {
  const n = Math.floor(Number(quantity));
  if (!Number.isFinite(n) || n < 1) return 0;
  return Math.min(n, getMaxQuantity(item));
}

/**
 * Normalize one cart line against the current catalog. Returns null when the
 * product no longer exists. Display fields (name/price/image) are refreshed
 * from merchData; the server ignores them anyway.
 */
export function sanitizeCartItem(raw, { keepQuantityZero = false } = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const item = findMerchItem(raw.id) || findMerchItemByName(raw.name);
  if (!item) return null;

  const size = item.sizes?.includes(raw.size) ? raw.size : '';
  const color = item.colors?.some((c) => c.value === raw.color)
    ? raw.color
    : item.colors?.[0]?.value || '';
  const quantity = clampQuantity(raw.quantity ?? 1, item);
  if (!quantity && !keepQuantityZero) return null;

  return {
    uid: typeof raw.uid === 'string' && raw.uid ? raw.uid : newUid(),
    id: item.id,
    name: item.name,
    price: item.price,
    image: getMerchImage(item, color),
    size,
    color,
    quantity,
  };
}

export function sanitizeCart(value) {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => sanitizeCartItem(entry)).filter(Boolean);
}

function loadCart() {
  if (typeof window === 'undefined') return [];
  try {
    const stored = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return sanitizeCart(parsed?.items);
  } catch {
    return [];
  }
}

function saveCart(cart) {
  if (typeof window === 'undefined') return;
  try {
    if (cart.length === 0) window.localStorage.removeItem(CART_STORAGE_KEY);
    else window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ v: 1, items: cart }));
  } catch {
    // storage full / disabled (private mode): the cart still works in memory
  }
}

/**
 * Request body for POST /api/create-checkout-session. Only id/size/color/
 * quantity are sent; the server prices everything from the catalog.
 * The staff pickup code (set on /checkout/pickup) is read from sessionStorage.
 */
export function buildCheckoutRequest(cart, { pickup = false } = {}) {
  let pickupCode = '';
  if (pickup && typeof window !== 'undefined') {
    try {
      pickupCode = window.sessionStorage.getItem(PICKUP_CODE_STORAGE_KEY) || '';
    } catch {
      pickupCode = '';
    }
  }
  return {
    cartItems: cart.map(({ id, size, color, quantity }) => ({ id, size, color, quantity })),
    pickup: Boolean(pickup),
    ...(pickup && { pickupCode }),
  };
}

export function CartProvider({ children }) {
  const [cart, setCart] = useState(loadCart);

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  // Keep tabs in sync.
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onStorage = (event) => {
      if (event.key === CART_STORAGE_KEY) setCart(loadCart());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  /**
   * Add a product ({id, size?, color?} — name-only legacy objects also work).
   * Identical id/size/color lines are merged; quantity is capped per line.
   */
  const addToCart = useCallback((product, quantity = 1) => {
    const line = sanitizeCartItem({ ...product, uid: undefined, quantity });
    if (!line) {
      console.warn('addToCart: unknown product', product?.id || product?.name);
      return;
    }
    setCart((prev) => {
      const existing = prev.find(
        (i) => i.id === line.id && i.size === line.size && i.color === line.color,
      );
      if (!existing) return [...prev, line];
      const max = getMaxQuantity(findMerchItem(line.id));
      return prev.map((i) => (i.uid === existing.uid
        ? { ...i, quantity: Math.min(i.quantity + line.quantity, max) }
        : i));
    });
  }, []);

  const updateCartItem = useCallback((uid, quantity) => {
    setCart((prev) => prev
      .map((item) => {
        if (item.uid !== uid) return item;
        const max = getMaxQuantity(findMerchItem(item.id));
        const n = Math.floor(Number(quantity));
        return { ...item, quantity: Number.isFinite(n) ? Math.min(n, max) : 0 };
      })
      .filter((item) => item.quantity > 0));
  }, []);

  const updateCartSize = useCallback((uid, newSize) => {
    setCart((prev) => prev.map((item) => (item.uid === uid ? { ...item, size: newSize } : item)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const getTotal = () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{ cart, addToCart, updateCartItem, updateCartSize, getTotal, setCart, clearCart }}
    >
      {children}
    </CartContext.Provider>
  );
}
