// Pure cart validation + Stripe line-item building for create-checkout-session.
// The browser is only trusted for {id, size, color, quantity}; everything that
// affects money or what Stripe displays comes from the server-side catalog.
import crypto from 'node:crypto';
import {
  findMerchItem,
  getMerchImage,
  getMaxQuantity,
  MAX_CART_LINES,
} from './catalog.js';

export class CheckoutValidationError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'CheckoutValidationError';
    this.code = code;
    this.status = 400;
  }
}

function fail(message, code) {
  throw new CheckoutValidationError(message, code);
}

function asOption(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Validate the raw cartItems array from the request body.
 * Returns normalized lines: [{ item, size, color, quantity }].
 * Throws CheckoutValidationError (status 400, user-facing message) on bad input.
 */
export function validateCart(cartItems) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    fail('Your cart is empty.', 'empty_cart');
  }
  if (cartItems.length > MAX_CART_LINES) {
    fail(`Too many different items in the cart (max ${MAX_CART_LINES}). Please remove some and try again.`, 'too_many_lines');
  }

  return cartItems.map((raw) => {
    if (!raw || typeof raw !== 'object') {
      fail('Your cart contains an invalid item. Please clear the cart and try again.', 'invalid_line');
    }

    const item = findMerchItem(raw.id);
    if (!item) {
      fail('An item in your cart is no longer available. Please remove it and try again.', 'unknown_item');
    }

    const max = getMaxQuantity(item);
    const quantity = typeof raw.quantity === 'string' && /^\d+$/.test(raw.quantity)
      ? Number(raw.quantity)
      : raw.quantity;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > max) {
      fail(`Quantity for “${item.name}” must be between 1 and ${max}.`, 'invalid_quantity');
    }

    let size = '';
    if (Array.isArray(item.sizes) && item.sizes.length > 0) {
      size = asOption(raw.size);
      if (!size) fail(`Please choose a size for “${item.name}”.`, 'missing_size');
      if (!item.sizes.includes(size)) fail(`“${size}” is not an available size for “${item.name}”.`, 'invalid_size');
    }

    let color = '';
    if (Array.isArray(item.colors) && item.colors.length > 0) {
      color = asOption(raw.color);
      if (!color) fail(`Please choose a color for “${item.name}”.`, 'missing_color');
      if (!item.colors.some((c) => c.value === color)) {
        fail(`“${color}” is not an available color for “${item.name}”.`, 'invalid_color');
      }
    }
    // Items without size/color options: any client-sent size/color is ignored.

    return { item, size, color, quantity };
  });
}

function absoluteImageUrl(siteUrl, path) {
  if (!path) return null;
  // Catalog paths are root-relative ("/SkullShirt.webp"); never allow host tricks.
  const url = new URL(path.startsWith('/') ? path : `/${path}`, siteUrl);
  return url.origin === new URL(siteUrl).origin ? url.href : null;
}

/** Build Stripe Checkout line_items from validated lines. */
export function buildLineItems(lines, siteUrl) {
  return lines.map(({ item, size, color, quantity }) => {
    const descriptionParts = [size && `Size: ${size}`, color && `Color: ${color}`].filter(Boolean);
    const image = absoluteImageUrl(siteUrl, getMerchImage(item, color));
    return {
      price_data: {
        currency: 'usd',
        product_data: {
          name: item.name,
          ...(image && { images: [image] }),
          ...(descriptionParts.length && { description: descriptionParts.join(' | ') }),
          metadata: {
            product_id: item.id,
            ...(size && { size }),
            ...(color && { color }),
          },
        },
        unit_amount: item.price,
      },
      quantity,
    };
  });
}

/** Constant-time comparison of the staff pickup code. */
export function isValidPickupCode(provided, expected) {
  if (typeof expected !== 'string' || expected.length === 0) return false;
  if (typeof provided !== 'string' || provided.length === 0) return false;
  const a = crypto.createHash('sha256').update(provided.trim()).digest();
  const b = crypto.createHash('sha256').update(expected.trim()).digest();
  return crypto.timingSafeEqual(a, b);
}
