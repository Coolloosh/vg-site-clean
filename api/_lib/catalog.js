// Server-side view of the merch catalog. Re-exports the bundled data module so
// prices/names/images used for Stripe never come from the browser.
// (Files under api/_lib are not deployed as functions; Vercel's file tracer
// bundles ../../src/merchData.js with every function that imports this.)
export {
  merchItems,
  findMerchItem,
  getMerchImage,
  getMaxQuantity,
  MAX_LINE_QUANTITY,
  MAX_CART_LINES,
  SHIPPING_FLAT_CENTS,
} from '../../src/merchData.js';
