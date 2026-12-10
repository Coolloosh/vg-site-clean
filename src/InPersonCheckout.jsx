// src/InPersonCheckout.jsx — staff-only pickup checkout at shows (/checkout/pickup).
// The staff pickup code is kept in sessionStorage; the cart drawer sends it as
// `pickupCode` (see buildCheckoutRequest in CartContext). Without a valid code
// the server ignores `pickup` and Stripe collects shipping.
import React, { useEffect, useState } from 'react';
import { PICKUP_CODE_STORAGE_KEY, useCart } from './CartContext';
import PageHero from './PageHero';
import { getMaxQuantity, getMerchImage, merchItems } from './merchData';

function readPickupCode() {
  try {
    return window.sessionStorage.getItem(PICKUP_CODE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export default function InPersonCheckout() {
  const { addToCart, clearCart } = useCart();
  const [feedbackId, setFeedbackId] = useState(null);
  const [errorId, setErrorId] = useState(null);
  const [quantities, setQuantities] = useState({});
  const [selectedColors, setSelectedColors] = useState({});
  const [selectedSizes, setSelectedSizes] = useState({});
  const [pickupCode, setPickupCode] = useState(readPickupCode);
  const [codeSaved, setCodeSaved] = useState(() => Boolean(readPickupCode()));

  // Clear the in-person cart when leaving the checkout pages via back/forward
  // (so it doesn't follow the next visitor on a shared device).
  useEffect(() => {
    const onPopState = () => {
      if (!window.location.pathname.startsWith('/checkout')) {
        clearCart();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [clearCart]);

  const savePickupCode = (e) => {
    e.preventDefault();
    const code = pickupCode.trim();
    try {
      if (code) window.sessionStorage.setItem(PICKUP_CODE_STORAGE_KEY, code);
      else window.sessionStorage.removeItem(PICKUP_CODE_STORAGE_KEY);
    } catch {
      // sessionStorage unavailable; nothing else to do
    }
    setCodeSaved(Boolean(code));
  };

  const forgetPickupCode = () => {
    try {
      window.sessionStorage.removeItem(PICKUP_CODE_STORAGE_KEY);
    } catch {
      // ignore
    }
    setPickupCode('');
    setCodeSaved(false);
  };

  const handleAdd = (item) => {
    const qty = Math.min(parseInt(quantities[item.id] || 1, 10), getMaxQuantity(item));
    const selectedColor = selectedColors[item.id] || item.colors?.[0]?.value || '';
    const selectedSize = selectedSizes[item.id] || '';
    if (item.sizes && !selectedSize) {
      setErrorId(item.id);
      setTimeout(() => setErrorId(null), 2000);
      return;
    }
    if (!isNaN(qty) && qty > 0) {
      addToCart({ id: item.id, size: selectedSize, color: selectedColor }, qty);
      setFeedbackId(item.id);
      setTimeout(() => setFeedbackId(null), 1500);
    }
  };

  const handleQuantityChange = (id, delta) => {
    setQuantities((prev) => {
      const current = parseInt(prev[id] || '1', 10);
      const item = merchItems.find((m) => m.id === id);
      const next = Math.min(Math.max(current + delta, 1), getMaxQuantity(item));
      return { ...prev, [id]: String(next) };
    });
  };

  const handleManualChange = (e, id) => {
    const value = e.target.value;
    if (/^\d*$/.test(value)) {
      setQuantities((prev) => ({ ...prev, [id]: value }));
    }
  };

  return (
    <div className="bg-black min-h-screen text-white">
      <PageHero
        image="/merch6.webp"
        title="In-Person Checkout"
        subtitle="Buy in person. No shipping will be collected."
        gradientClass="bg-gradient-to-b from-transparent via-black/30 to-black"
        imageClass="object-[55%_top] sm:object-top brightness-50 scale-85"
      />

      <div className="-mt-24 relative z-20 px-6 pt-20 pb-24">
        <form
          onSubmit={savePickupCode}
          className="max-w-md mx-auto mb-10 rounded-xl border border-purple-700 bg-gray-900 p-4"
        >
          <label htmlFor="pickup-code" className="block text-sm font-bold uppercase tracking-wide text-purple-300 mb-2">
            Staff pickup code
          </label>
          <div className="flex gap-2">
            <input
              id="pickup-code"
              type="password"
              autoComplete="off"
              value={pickupCode}
              onChange={(e) => {
                setPickupCode(e.target.value);
                setCodeSaved(false);
              }}
              className="flex-1 px-3 py-2 bg-gray-800 border border-purple-600 rounded text-white"
            />
            <button type="submit" className="px-4 py-2 rounded bg-purple-600 hover:bg-purple-500 font-bold text-sm">
              Save
            </button>
          </div>
          <p className="mt-2 text-xs text-purple-200" role="status">
            {codeSaved ? (
              <>
                Code saved for this browser session.{' '}
                <button type="button" onClick={forgetPickupCode} className="underline hover:text-white">
                  Forget code
                </button>
              </>
            ) : (
              'Without a valid code, checkout will ask for a shipping address and charge shipping.'
            )}
          </p>
        </form>

        <h1 className="text-4xl font-bold text-purple-400 mb-12 text-center">Available Merch</h1>
        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-10">
          {merchItems.map((item) => {
            const qty = quantities[item.id] || '1';
            const selectedColor = selectedColors[item.id] || item.colors?.[0]?.value || '';
            return (
              <div
                key={item.id}
                className="group transform transition-transform hover:scale-[1.03] bg-gray-900 rounded-xl border border-purple-700 shadow-md"
              >
                <div className="relative h-72 w-full overflow-hidden rounded-t-xl">
                  <img
                    src={getMerchImage(item, selectedColor)}
                    alt={item.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  {item.badge && (
                    <div className="absolute top-3 left-3 bg-purple-800 text-white text-xs font-bold px-3 py-1 rounded-full shadow">
                      {item.badge}
                    </div>
                  )}
                </div>
                <div className="p-4 text-center">
                  <h2 className="text-xl font-semibold text-white">{item.name}</h2>
                  <p className="text-green-400 font-semibold text-sm mt-1">
                    ${(item.price / 100).toFixed(2)}
                  </p>
                  {item.colors && (
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {item.colors.map((color) => (
                        <button
                          key={color.value}
                          type="button"
                          onClick={() => setSelectedColors((prev) => ({ ...prev, [item.id]: color.value }))}
                          className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold transition ${
                            selectedColor === color.value
                              ? 'border-green-400 text-green-400 bg-green-400/10'
                              : 'border-purple-700 text-purple-200 bg-gray-950 hover:border-purple-400'
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-full border border-white/40"
                            style={{ backgroundColor: color.swatch }}
                          />
                          {color.name}
                        </button>
                      ))}
                    </div>
                  )}
                  {item.sizes && (
                    <select
                      aria-label={`Size for ${item.name}`}
                      value={selectedSizes[item.id] || ''}
                      onChange={(e) => setSelectedSizes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      className={`mt-3 w-full p-2 rounded bg-gray-800 border ${
                        errorId === item.id ? 'border-red-500' : 'border-purple-600'
                      }`}
                    >
                      <option value="">Select Size</option>
                      {item.sizes.map((size) => (
                        <option key={size} value={size}>{size}</option>
                      ))}
                    </select>
                  )}
                  {errorId === item.id && (
                    <p className="mt-1 text-sm text-red-400" role="alert">Please select a size.</p>
                  )}
                  <div className="mt-3 flex items-center justify-center gap-2">
                    <button
                      aria-label={`Decrease quantity of ${item.name}`}
                      className="px-2 py-1 bg-purple-600 text-white rounded hover:bg-purple-500"
                      onClick={() => handleQuantityChange(item.id, -1)}
                    >
                      -
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      aria-label={`Quantity of ${item.name}`}
                      value={qty}
                      onChange={(e) => handleManualChange(e, item.id)}
                      className="w-14 text-center px-2 py-1 bg-gray-800 border border-purple-600 rounded text-white"
                    />
                    <button
                      aria-label={`Increase quantity of ${item.name}`}
                      className="px-2 py-1 bg-purple-600 text-white rounded hover:bg-purple-500"
                      onClick={() => handleQuantityChange(item.id, 1)}
                    >
                      +
                    </button>
                  </div>
                  <button
                    onClick={() => handleAdd(item)}
                    className={`mt-4 py-2 px-6 rounded-full font-bold text-sm transition-all duration-300 ${
                      feedbackId === item.id
                        ? 'bg-green-600 text-white'
                        : 'bg-purple-600 hover:bg-purple-500 text-white'
                    }`}
                  >
                    {feedbackId === item.id ? '✓ Added!' : 'Add to Cart'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
