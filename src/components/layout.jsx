// layout.jsx — site shell: header/nav, cart drawer, <main> outlet, shared footer.
// Breakpoints are CSS-only: the full desktop nav appears at `xl` (>=1280px); below that a menu button.
import React, { Suspense, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, ShoppingCart, User, X } from 'lucide-react';
import { useCart, buildCheckoutRequest } from '../CartContext';
import { merchItems, MAX_LINE_QUANTITY, SHIPPING_FLAT_CENTS } from '../merchData';
import { useAuth } from '../AuthContext';
import ErrorBoundary from './ErrorBoundary';
import Footer from './Footer';
import RadioPlayer from './RadioPlayer';
import SocialLinks from './SocialLinks';
import { COVERS_URL } from '../config/social';
import { applyPageMetaDefaults } from '../hooks/usePageMeta';

const logo = '/crop.png';

const SHOWS_ITEMS = [
  { to: '/shows', label: 'Upcoming Shows' },
  { to: '/past-shows', label: 'Past Shows' },
];
const GALLERY_ITEMS = [
  { to: '/gallery/photos', label: 'Photos' },
  { to: '/gallery/videos', label: 'Videos' },
];

const GENERIC_CHECKOUT_ERROR =
  'We couldn’t start checkout. Please try again in a moment. Your cart is still saved.';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Keeps Tab / Shift+Tab inside `container`. */
function trapTab(e, container) {
  if (e.key !== 'Tab' || !container) return;
  const nodes = Array.from(container.querySelectorAll(FOCUSABLE)).filter((n) => n.offsetParent !== null);
  if (nodes.length === 0) return;
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

const desktopLinkClass = ({ isActive }) =>
  `uppercase tracking-widest font-bold transition-colors ${isActive ? 'text-green-400' : 'text-white hover:text-green-400'}`;

const mobileLinkClass = ({ isActive }) =>
  `uppercase tracking-widest font-bold ${isActive ? 'text-green-400' : 'text-white'}`;

const mobileSubLinkClass = ({ isActive }) => `text-lg ${isActive ? 'text-green-400' : 'text-purple-300'}`;

function RouteFallback() {
  // Same black canvas as every page, so nothing shifts when the route chunk arrives.
  // The spinner only fades in after 300 ms, so fast loads show nothing at all.
  return (
    <div className="min-h-screen bg-black flex items-center justify-center" aria-busy="true">
      <div className="animate-fade-in [animation-delay:300ms] flex flex-col items-center gap-3">
        <span className="w-10 h-10 rounded-full border-4 border-purple-700 border-t-green-400 animate-spin" />
        <span className="text-xs uppercase tracking-[0.3em] text-purple-300">Tuning up…</span>
      </div>
    </div>
  );
}

function NavDropdown({ id, label, items, openMenu, setOpenMenu }) {
  const { pathname } = useLocation();
  const open = openMenu === id;
  const buttonRef = useRef(null);
  const containerRef = useRef(null);
  const hoverTimer = useRef(null);
  const openedByHover = useRef(false);
  const active = items.some((i) => pathname === i.to || pathname.startsWith(`${i.to}/`));
  const menuId = `${id}-menu`;

  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  const close = () => setOpenMenu((cur) => (cur === id ? null : cur));

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={() => {
        clearTimeout(hoverTimer.current);
        if (!open) openedByHover.current = true;
        setOpenMenu(id);
      }}
      onMouseLeave={() => {
        hoverTimer.current = setTimeout(close, 200);
      }}
      onBlur={(e) => {
        if (!containerRef.current?.contains(e.relatedTarget)) close();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          setOpenMenu(null);
          buttonRef.current?.focus();
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => {
          // A mouse hover already opened it: the click shouldn't immediately close it again.
          if (openedByHover.current) {
            openedByHover.current = false;
            setOpenMenu(id);
          } else {
            setOpenMenu(open ? null : id);
          }
        }}
        className={`flex items-center gap-1 uppercase tracking-widest font-bold transition-colors ${
          active ? 'text-green-400' : 'text-white hover:text-green-400'
        }`}
      >
        {label}
        <ChevronDown size={14} aria-hidden="true" className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <ul
        id={menuId}
        hidden={!open}
        className="absolute left-1/2 -translate-x-1/2 top-full mt-2 min-w-[11rem] py-1 bg-black/90 backdrop-blur-md border border-purple-700 rounded-lg shadow-xl z-50"
      >
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end
              onClick={() => setOpenMenu(null)}
              className={({ isActive }) =>
                `block px-6 py-2 whitespace-nowrap hover:bg-purple-800 focus:bg-purple-800 focus:outline-none ${
                  isActive ? 'text-green-400' : 'text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CartButton({ count, onOpen, size = 22 }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative text-white hover:text-green-400 transition-colors"
      aria-label={count > 0 ? `Open cart, ${count} item${count === 1 ? '' : 's'}` : 'Open cart (empty)'}
    >
      <ShoppingCart size={size} aria-hidden="true" />
      {count > 0 && (
        <span aria-hidden="true" className="absolute -top-2 -right-2 text-xs bg-purple-600 rounded-full px-1.5">
          {count}
        </span>
      )}
    </button>
  );
}

function CartDrawer({ onClose }) {
  const { cart, updateCartItem, updateCartSize, getTotal } = useCart();
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const titleId = useId();
  const [checkoutState, setCheckoutState] = useState({ status: 'idle', error: '' });

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  const startCheckout = async () => {
    setCheckoutState({ status: 'loading', error: '' });
    try {
      const isInPerson = window.location.pathname === '/checkout/pickup';
      // Only id/size/color/quantity (+ pickup code) are sent; the server looks up names and prices.
      const res = await fetch('/api/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildCheckoutRequest(cart, { pickup: isInPerson })),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        window.location.href = data.url;
        return;
      }
      console.error('Checkout error:', res.status, data.code || data.error);
      // 400 messages are written for customers (e.g. "That size is no longer available").
      setCheckoutState({
        status: 'error',
        error: res.status === 400 && data.error ? data.error : GENERIC_CHECKOUT_ERROR,
      });
    } catch (err) {
      console.error('Checkout error:', err);
      setCheckoutState({ status: 'error', error: GENERIC_CHECKOUT_ERROR });
    }
  };

  return (
    <div className="fixed inset-0 z-[999]">
      <div className="absolute inset-0 bg-black/60" aria-hidden="true" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          trapTab(e, panelRef.current);
        }}
        className="absolute top-0 right-0 w-full sm:w-96 h-full bg-gray-950 text-white shadow-xl p-6 overflow-y-auto"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close cart"
          className="absolute top-4 right-4 p-1 text-gray-300 hover:text-white"
        >
          <X size={24} aria-hidden="true" />
        </button>
        <h2 id={titleId} className="text-2xl font-bold mb-6">
          Your Cart
        </h2>
        {cart.length === 0 ? (
          <p>Your cart is empty.</p>
        ) : (
          <div className="space-y-4">
            {cart.map((item) => (
              <div key={item.uid} className="border-b border-gray-700 pb-4 flex gap-4 items-start">
                <img
                  src={item.image}
                  alt=""
                  loading="lazy"
                  className="w-20 h-20 object-cover rounded shadow-md border border-purple-700"
                />
                <div className="flex-1">
                  <h3 className="font-bold text-lg">{item.name}</h3>
                  {item.color && <p className="text-sm text-purple-400 mb-2">Color: {item.color}</p>}
                  {item.size && (
                    <label className="block text-sm text-purple-400 mb-2">
                      Size:
                      <select
                        className="ml-2 bg-gray-800 text-white rounded px-2 py-1"
                        value={item.size}
                        onChange={(e) => updateCartSize(item.uid, e.target.value)}
                      >
                        {(merchItems.find((m) => m.id === item.id)?.sizes || [item.size]).map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <p className="text-sm">${(item.price / 100).toFixed(2)} each</p>
                  <div className="flex items-center gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => updateCartItem(item.uid, item.quantity - 1)}
                      className="px-2 py-1 bg-gray-800 rounded"
                      aria-label={item.quantity <= 1 ? `Remove ${item.name} from cart` : `Decrease quantity of ${item.name}`}
                    >
                      −
                    </button>
                    <span aria-live="polite" aria-label={`Quantity ${item.quantity}`}>
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartItem(item.uid, item.quantity + 1)}
                      disabled={item.quantity >= MAX_LINE_QUANTITY}
                      className="px-2 py-1 bg-gray-800 rounded disabled:opacity-40"
                      aria-label={`Increase quantity of ${item.name}`}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            ))}
            <p className="text-right text-lg mt-4">Subtotal: ${(getTotal() / 100).toFixed(2)}</p>
            <p className="text-right text-sm text-gray-400">
              ${(SHIPPING_FLAT_CENTS / 100).toFixed(0)} flat shipping (US only), added at checkout.{' '}
              <Link to="/shipping-returns" onClick={onClose} className="underline hover:text-white">
                Shipping &amp; returns
              </Link>
            </p>
            {checkoutState.status === 'error' && (
              <p role="alert" className="mt-4 rounded-lg border border-red-500 bg-red-950/60 px-4 py-3 text-sm text-red-200">
                {checkoutState.error}
              </p>
            )}
            <button
              type="button"
              onClick={startCheckout}
              disabled={checkoutState.status === 'loading'}
              className="mt-6 bg-green-500 hover:bg-green-400 disabled:opacity-60 disabled:cursor-wait w-full py-3 rounded-full font-bold text-black"
            >
              {checkoutState.status === 'loading' ? 'Starting checkout…' : 'Proceed to Checkout'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Layout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { cart } = useCart();
  const { currentUser, logout } = useAuth();
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState(null); // id of the open desktop dropdown
  const [lastPath, setLastPath] = useState(pathname);
  const menuButtonRef = useRef(null);
  const mobilePanelRef = useRef(null);
  const mobileCloseRef = useRef(null);
  const cartReturnFocusRef = useRef(null);
  const desktopNavRef = useRef(null);
  const mainRef = useRef(null);
  const firstRender = useRef(true);

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const accountLabel = currentUser?.displayName || currentUser?.email || 'Account';

  // Close menus whenever the route changes (state reset during render, per React docs).
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMobileOpen(false);
    setOpenMenu(null);
  }

  // Reset <head> tags for the new route before the page's own usePageMeta runs.
  useLayoutEffect(() => {
    applyPageMetaDefaults(pathname);
  }, [pathname]);

  // a11y: after client-side navigation, move focus to the new page's content.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  // Mobile menu: lock page scroll, focus the close button, close when the viewport reaches `xl`.
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    mobileCloseRef.current?.focus();
    const mq = window.matchMedia('(min-width: 1280px)');
    const onChange = (e) => e.matches && setMobileOpen(false);
    mq.addEventListener?.('change', onChange);
    return () => {
      document.body.style.overflow = prevOverflow;
      mq.removeEventListener?.('change', onChange);
    };
  }, [mobileOpen]);

  // Desktop dropdowns: close on outside click.
  useEffect(() => {
    if (!openMenu) return undefined;
    const onPointerDown = (e) => {
      if (!desktopNavRef.current?.contains(e.target)) setOpenMenu(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [openMenu]);

  const closeMobile = useCallback(() => {
    setMobileOpen(false);
    menuButtonRef.current?.focus();
  }, []);

  const openCart = () => {
    cartReturnFocusRef.current = document.activeElement;
    setCartOpen(true);
  };
  const closeCart = useCallback(() => {
    setCartOpen(false);
    // Return focus to whatever opened the cart; if that is gone (e.g. the closed menu), use the menu button.
    const el = cartReturnFocusRef.current;
    if (el && el.isConnected && el.offsetParent !== null) el.focus();
    else menuButtonRef.current?.focus();
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const logoBadge = (sizeClasses) => (
    <span
      className={`flex items-center justify-center rounded-full border-4 border-white bg-white shadow-[0_0_40px_rgba(255,255,255,0.2)] ${sizeClasses}`}
    >
      <img src={logo} alt="" width="112" height="112" decoding="async" className="w-full h-full object-contain" />
    </span>
  );

  return (
    <div className="bg-black text-white font-sans min-h-screen relative overflow-x-hidden flex flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[1000] focus:rounded focus:bg-green-400 focus:px-4 focus:py-2 focus:font-bold focus:text-black"
      >
        Skip to content
      </a>

      <header className="absolute top-0 left-0 right-0 z-50 bg-transparent">
        {/* COMPACT BAR (< xl): menu button, logo, account + cart */}
        <div className="flex xl:hidden items-center justify-between px-4 py-4">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileOpen}
            aria-controls="site-menu"
            className="p-1 text-white"
          >
            <Menu size={32} aria-hidden="true" />
          </button>

          <Link to="/" aria-label="Vanylla Godzylla home" className="translate-y-[2px]">
            {logoBadge('w-20 h-20')}
          </Link>

          <div className="flex gap-4 items-center translate-y-[2px]">
            <Link to="/login" aria-label={currentUser ? `Account: ${accountLabel}` : 'Account / sign in'} className="text-white hover:text-green-400">
              <User size={24} aria-hidden="true" />
            </Link>
            <CartButton count={cartCount} onOpen={openCart} size={24} />
          </div>
        </div>

        {/* MENU OVERLAY (< xl) */}
        {mobileOpen && (
          <div
            id="site-menu"
            ref={mobilePanelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            onKeyDown={(e) => {
              if (e.key === 'Escape') closeMobile();
              trapTab(e, mobilePanelRef.current);
            }}
            onClick={(e) => {
              // Any link click closes the menu (also when it points at the page you're already on).
              if (e.target.closest('a')) setMobileOpen(false);
            }}
            className="xl:hidden fixed inset-0 bg-black z-[60] overflow-y-auto pt-6 pb-12 px-6 flex flex-col"
          >
            <div className="flex justify-between items-center mb-10">
              <button ref={mobileCloseRef} type="button" onClick={closeMobile} aria-label="Close menu" className="p-1 text-white">
                <X size={32} aria-hidden="true" />
              </button>
              <Link to="/" aria-label="Vanylla Godzylla home" className="translate-y-[2px]">
                {logoBadge('w-20 h-20')}
              </Link>
              <CartButton
                count={cartCount}
                onOpen={() => {
                  setMobileOpen(false);
                  openCart();
                }}
                size={24}
              />
            </div>

            <nav aria-label="Main">
              <ul className="flex flex-col gap-6 text-2xl">
                <li><NavLink to="/music" className={mobileLinkClass}>Music</NavLink></li>
                <li>
                  <span className="uppercase tracking-widest font-bold text-white">Shows</span>
                  <ul className="ml-4 mt-2 flex flex-col gap-2">
                    {SHOWS_ITEMS.map((i) => (
                      <li key={i.to}><NavLink to={i.to} end className={mobileSubLinkClass}>{i.label}</NavLink></li>
                    ))}
                  </ul>
                </li>
                <li><NavLink to="/merch" className={mobileLinkClass}>Merch</NavLink></li>
                <li><NavLink to="/band" className={mobileLinkClass}>Band</NavLink></li>
                <li>
                  <span className="uppercase tracking-widest font-bold text-white">Gallery</span>
                  <ul className="ml-4 mt-2 flex flex-col gap-2">
                    {GALLERY_ITEMS.map((i) => (
                      <li key={i.to}><NavLink to={i.to} end className={mobileSubLinkClass}>{i.label}</NavLink></li>
                    ))}
                  </ul>
                </li>
                <li><NavLink to="/fanclub" className={mobileLinkClass}>Fan Club</NavLink></li>
                <li><NavLink to="/contact" className={mobileLinkClass}>Contact</NavLink></li>
                <li>
                  <NavLink to="/login" className={mobileLinkClass}>{currentUser ? accountLabel : 'Account'}</NavLink>
                </li>
                {currentUser && (
                  <li>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="uppercase tracking-widest text-2xl font-bold text-purple-300"
                    >
                      Sign out
                    </button>
                  </li>
                )}
                <li>
                  <a href={COVERS_URL} target="_blank" rel="noopener noreferrer" className={mobileLinkClass({ isActive: false })}>
                    Covers <span className="sr-only">(VG Covers site, opens in a new tab)</span>
                  </a>
                </li>
              </ul>
            </nav>

            <div className="mt-14 pt-6 border-t border-purple-700 flex justify-center">
              <SocialLinks className="flex items-center gap-6" iconClassName="w-7 h-7" />
            </div>
          </div>
        )}

        {/* DESKTOP NAV (>= xl) */}
        <nav aria-label="Main" ref={desktopNavRef} className="hidden xl:flex justify-center items-center py-4">
          <div className="flex items-center gap-10">
            <div className="flex gap-7 items-center">
              <SocialLinks
                className="hidden 2xl:flex items-center gap-3 pr-3"
                iconClassName="w-5 h-5"
                linkClassName="text-white hover:text-green-400 transition-colors"
              />
              <NavLink to="/music" className={desktopLinkClass}>Music</NavLink>
              <NavDropdown id="nav-shows" label="Shows" items={SHOWS_ITEMS} openMenu={openMenu} setOpenMenu={setOpenMenu} />
              <NavLink to="/merch" className={desktopLinkClass}>Merch</NavLink>
              <NavLink to="/band" className={desktopLinkClass}>Band</NavLink>
            </div>

            <Link
              to="/"
              aria-label="Vanylla Godzylla home"
              className="block transition-transform duration-300 hover:scale-110 focus-visible:scale-110"
            >
              {logoBadge('w-28 h-28')}
            </Link>

            <div className="flex gap-7 items-center">
              <NavDropdown id="nav-gallery" label="Gallery" items={GALLERY_ITEMS} openMenu={openMenu} setOpenMenu={setOpenMenu} />
              <NavLink to="/fanclub" className={desktopLinkClass}>Fan Club</NavLink>
              <NavLink to="/contact" className={desktopLinkClass}>Contact</NavLink>
              <a href={COVERS_URL} target="_blank" rel="noopener noreferrer" className={desktopLinkClass({ isActive: false })}>
                Covers <span className="sr-only">(VG Covers site, opens in a new tab)</span>
              </a>
              <CartButton count={cartCount} onOpen={openCart} size={20} />
              {currentUser ? (
                <div className="flex items-center gap-3">
                  <NavLink
                    to="/login"
                    className="max-w-36 truncate text-sm font-bold text-purple-200 hover:text-green-400"
                    title={accountLabel}
                  >
                    {accountLabel}
                  </NavLink>
                  <button type="button" onClick={handleLogout} className="hover:text-green-400" aria-label="Sign out">
                    <LogOut size={20} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <NavLink to="/login" className="hover:text-green-400" aria-label="Account / sign in">
                  <User size={20} aria-hidden="true" />
                </NavLink>
              )}
            </div>
          </div>
        </nav>
      </header>

      {cartOpen && <CartDrawer onClose={closeCart} />}

      <main id="main" ref={mainRef} tabIndex={-1} className="flex-1 focus:outline-none">
        <ErrorBoundary>
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>

      <Footer />

      {/*
        V.G. RADIO MOUNT POINT: the persistent player (src/components/RadioPlayer.jsx).
        It lives in Layout, outside <main> and the route <Outlet/>, so playback survives navigation.
      */}
      <RadioPlayer />
    </div>
  );
}
