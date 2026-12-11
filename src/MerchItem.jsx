// MerchItem.jsx — product page (/merch/:itemId)
import React, { useId, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useCart } from './CartContext';
import ResponsiveImage from './media/ResponsiveImage';
import usePageMeta from './hooks/usePageMeta';
import { findMerchItem, getMaxQuantity, getMerchImage, merchItems, SHIPPING_FLAT_CENTS } from './merchData';

const formatPrice = (cents) => `$${(cents / 100).toFixed(2)}`;

// OWNER-VERIFY: confirm measurements against the actual blanks you print on (the Ice Cream Tee is a
// Gildan; the others are unconfirmed). These are typical unisex adult tee measurements, in inches,
// measured flat: chest = armpit to armpit, length = top of shoulder to hem.
const TEE_SIZE_CHART = [
  { size: 'S', chest: 18, length: 28 },
  { size: 'M', chest: 20, length: 29 },
  { size: 'L', chest: 22, length: 30 },
  { size: 'XL', chest: 24, length: 31 },
  { size: 'XXL', chest: 26, length: 32 },
];

function SizeChart({ sizes }) {
  const rows = TEE_SIZE_CHART.filter((row) => sizes.includes(row.size));
  if (!rows.length) return null;
  return (
    <details className="mb-4 rounded-lg border border-purple-800 bg-gray-950 px-4 py-3 text-sm">
      <summary className="cursor-pointer font-semibold text-purple-200 hover:text-green-400">Size chart</summary>
      <table className="mt-3 w-full text-left text-gray-200">
        <caption className="mb-2 text-left text-xs text-gray-300">
          Approximate unisex fit, measured flat in inches. Between sizes? Size up.
        </caption>
        <thead>
          <tr className="border-b border-purple-800 text-purple-200">
            <th scope="col" className="py-1 pr-4 font-semibold">Size</th>
            <th scope="col" className="py-1 pr-4 font-semibold">Chest (pit to pit)</th>
            <th scope="col" className="py-1 font-semibold">Length</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.size} className="border-b border-purple-900/60 last:border-0">
              <th scope="row" className="py-1 pr-4 font-semibold">{row.size}</th>
              <td className="py-1 pr-4">{row.chest}&quot;</td>
              <td className="py-1">{row.length}&quot;</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

function ProductNotFound() {
  return (
    <div className="min-h-[60vh] bg-black text-white px-6 pt-36 pb-24 text-center">
      <h1 className="text-3xl font-bold text-purple-300 mb-4">Item not found</h1>
      <p className="text-gray-300 mb-8">That piece of merch doesn&rsquo;t exist (or it sold out and slithered away).</p>
      <Link to="/merch" className="inline-block rounded-full bg-green-500 px-7 py-3 font-bold text-black hover:bg-green-400">
        Back to all merch
      </Link>
    </div>
  );
}

export default function MerchItem() {
  const { itemId } = useParams();
  const product = findMerchItem(itemId);

  usePageMeta({
    title: product ? product.name : 'Item not found',
    description: product
      ? `${product.description} ${formatPrice(product.price)} — official Vanylla Godzylla merch.`
      : undefined,
    image: product?.image,
    canonicalPath: product ? `/merch/${product.id}` : undefined,
    noindex: !product,
  });

  if (!product) return <ProductNotFound />;
  // key: navigating between products remounts the view, so size/color/qty/feedback start fresh.
  return <ProductView key={product.id} product={product} />;
}

function ProductView({ product }) {
  const ids = useId();
  const sizeRef = useRef(null);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState(product.colors?.[0]?.value || '');
  const [quantity, setQuantity] = useState(1);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text }
  const { addToCart } = useCart();

  const maxQuantity = getMaxQuantity(product);
  const image = getMerchImage(product, selectedColor);
  const isApparel = Array.isArray(product.sizes) && product.sizes.length > 0;
  const sizeId = `${ids}-size`;
  const qtyId = `${ids}-qty`;
  const feedbackId = `${ids}-feedback`;
  const sizeError = feedback?.type === 'error' && feedback.field === 'size';

  const handleAddToCart = () => {
    if (isApparel && !selectedSize) {
      setFeedback({ type: 'error', field: 'size', text: 'Please choose a size first.' });
      sizeRef.current?.focus();
      return;
    }
    if (product.colors && !selectedColor) {
      setFeedback({ type: 'error', field: 'color', text: 'Please choose a color first.' });
      return;
    }
    addToCart({ id: product.id, size: selectedSize, color: selectedColor }, quantity);
    const variant = [selectedColor, selectedSize].filter(Boolean).join(', ');
    setFeedback({
      type: 'success',
      text: `Added ${quantity} × ${product.name}${variant ? ` (${variant})` : ''} to your cart. Open the cart icon at the top to check out.`,
    });
  };

  const recommendations = merchItems.filter((item) => item.id !== product.id).slice(0, 3);

  return (
    <div className="bg-black text-white px-4 sm:px-6 pt-32 md:pt-40 pb-24">
      <div className="max-w-4xl mx-auto">
        <p className="mb-6 text-sm">
          <Link to="/merch" className="text-purple-200 hover:text-green-400">&larr; All merch</Link>
        </p>
        <div className="flex flex-col md:flex-row gap-8 items-start">
          <div className="w-full md:w-1/2">
            <ResponsiveImage
              key={image}
              src={image}
              alt={`${product.name}${selectedColor ? ` in ${selectedColor}` : ''}`}
              sizes="(min-width: 896px) 432px, (min-width: 768px) 48vw, 92vw"
              priority
              className="w-full h-auto rounded-xl border border-purple-700 bg-gray-900"
            />
          </div>
          <div className="flex-1 w-full">
            <h1 className="text-3xl font-bold text-purple-300 mb-2">{product.name}</h1>
            <p className="text-green-400 text-xl font-semibold mb-4">{formatPrice(product.price)}</p>
            <p className="text-purple-100 mb-6">{product.description}</p>

            {product.colors && (
              <fieldset className="mb-4">
                <legend className="text-sm font-bold uppercase tracking-wide text-purple-200 mb-2">Color</legend>
                <div className="grid grid-cols-3 gap-2">
                  {product.colors.map((color) => (
                    <button
                      key={color.value}
                      type="button"
                      aria-pressed={selectedColor === color.value}
                      onClick={() => setSelectedColor(color.value)}
                      className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 font-bold transition ${
                        selectedColor === color.value
                          ? 'border-green-400 text-green-400 bg-green-400/10'
                          : 'border-purple-700 text-purple-200 bg-gray-900 hover:border-purple-400'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="h-4 w-4 rounded-full border border-white/40"
                        style={{ backgroundColor: color.swatch }}
                      />
                      {color.name}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            <div className={`mb-4 grid gap-4 ${isApparel ? 'grid-cols-[1fr_6rem]' : 'grid-cols-[6rem]'}`}>
              {isApparel && (
                <div>
                  <label htmlFor={sizeId} className="block text-sm font-bold uppercase tracking-wide text-purple-200 mb-2">
                    Size
                  </label>
                  <select
                    id={sizeId}
                    ref={sizeRef}
                    value={selectedSize}
                    onChange={(e) => {
                      setSelectedSize(e.target.value);
                      if (sizeError) setFeedback(null);
                    }}
                    aria-invalid={sizeError || undefined}
                    aria-describedby={sizeError ? feedbackId : undefined}
                    className={`w-full p-2.5 rounded bg-gray-800 border ${sizeError ? 'border-red-500 ring-2 ring-red-500' : 'border-purple-600'}`}
                  >
                    <option value="">Select size</option>
                    {product.sizes.map((size) => (
                      <option key={size} value={size}>{size}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label htmlFor={qtyId} className="block text-sm font-bold uppercase tracking-wide text-purple-200 mb-2">
                  Qty
                </label>
                <select
                  id={qtyId}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full p-2.5 rounded bg-gray-800 border border-purple-600"
                >
                  {Array.from({ length: maxQuantity }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
            </div>

            {isApparel && <SizeChart sizes={product.sizes} />}

            <button
              type="button"
              onClick={handleAddToCart}
              className="bg-purple-600 hover:bg-purple-500 w-full py-3 rounded-full font-bold text-white transition shadow-[0_0_20px_rgba(147,51,234,0.35)]"
            >
              Add to Cart
            </button>

            <p className="mt-3 text-sm text-gray-300">
              {formatPrice(SHIPPING_FLAT_CENTS)} flat shipping (US) · local pickup available at shows ·{' '}
              <Link to="/shipping-returns" className="underline hover:text-green-400">Shipping &amp; returns</Link>
            </p>

            <div id={feedbackId} aria-live="polite" className="min-h-[1.5rem]">
              {feedback && (
                <p
                  className={`mt-3 rounded-lg border px-4 py-2 text-sm font-semibold ${
                    feedback.type === 'error'
                      ? 'border-red-500 bg-red-950/60 text-red-200'
                      : 'border-green-500 bg-green-950/50 text-green-300'
                  }`}
                >
                  {feedback.text}
                </p>
              )}
            </div>
          </div>
        </div>

        <section className="mt-16" aria-labelledby={`${ids}-more`}>
          <h2 id={`${ids}-more`} className="text-2xl font-bold mb-4 text-purple-300">You might also like</h2>
          <ul className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {recommendations.map((item) => (
              <li key={item.id}>
                <Link
                  to={`/merch/${item.id}`}
                  className="block bg-gray-900 p-4 rounded-lg border border-purple-700 shadow transition md:hover:shadow-purple-600 md:hover:-translate-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-400"
                >
                  <ResponsiveImage
                    src={item.image}
                    alt={item.name}
                    sizes="(min-width: 896px) 260px, (min-width: 640px) 30vw, 90vw"
                    className="w-full h-48 object-cover rounded mb-3"
                  />
                  <h3 className="text-lg font-bold text-white">{item.name}</h3>
                  <p className="text-green-400 text-sm">{formatPrice(item.price)}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
