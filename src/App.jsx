import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import React, { lazy } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import { CartProvider } from './CartContext';
import Layout from './components/layout.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import ScrollToTop from './ScrollToTop';
// Home stays in the entry chunk: it is the most common landing page, so it renders without a
// second round-trip. Every other route is its own lazily loaded chunk (Suspense lives in Layout).
import VanyllaGodzyllaSite from './VanyllaGodzyllaSite';

const BandPage = lazy(() => import('./BandPage'));
const MusicCatalog = lazy(() => import('./MusicCatalog'));
const MusicRelease = lazy(() => import('./MusicRelease'));
const CoverRelease = lazy(() => import('./CoverRelease.jsx'));
const BookingPage = lazy(() => import('./BookingPage'));
const MerchCatalog = lazy(() => import('./MerchCatalog.jsx'));
const MerchItem = lazy(() => import('./MerchItem'));
const UpcomingShowsPage = lazy(() => import('./UpcomingShowsPage'));
const PastShowsPage = lazy(() => import('./PastShowsPage'));
const ShowDetail = lazy(() => import('./ShowDetail'));
const PhotoGallery = lazy(() => import('./PhotoGallery'));
const VideoGallery = lazy(() => import('./VideoGallery'));
const PhotoGalleryDetail = lazy(() => import('./PhotoGalleryDetail'));
const VideoGalleryDetail = lazy(() => import('./VideoGalleryDetail'));
const FanclubSignupPage = lazy(() => import('./FanClub'));
const ContactPage = lazy(() => import('./ContactPage.jsx'));
const SuccessPage = lazy(() => import('./SuccessPage.jsx'));
const CancelPage = lazy(() => import('./CancelPage.jsx'));
const InPersonCheckout = lazy(() => import('./InPersonCheckout.jsx'));
const LoginPage = lazy(() => import('./LoginPage.jsx'));
const Privacy = lazy(() => import('./pages/Privacy.jsx'));
const ShippingReturns = lazy(() => import('./pages/ShippingReturns.jsx'));
const NotFound = lazy(() => import('./components/NotFound.jsx'));

export default function App() {
  return (
    <CartProvider>
      <Router>
        <AuthProvider>
          <ScrollToTop />
          <ErrorBoundary>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<VanyllaGodzyllaSite />} />
                <Route path="/band" element={<BandPage />} />
                <Route path="/music" element={<MusicCatalog />} />
                <Route path="/music/:releaseId" element={<MusicRelease />} />
                <Route path="/music/covers/:coverId" element={<CoverRelease />} />
                <Route path="/booking" element={<BookingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/merch" element={<MerchCatalog />} />
                <Route path="/merch/:itemId" element={<MerchItem />} />
                <Route path="/shows" element={<UpcomingShowsPage />} />
                {/* Every show (calendar + legacy archive, incl. old URLs/aliases) renders here. */}
                <Route path="/shows/:slug" element={<ShowDetail />} />
                <Route path="/past-shows" element={<PastShowsPage />} />
                <Route path="/gallery/photos" element={<PhotoGallery />} />
                <Route path="/gallery/videos" element={<VideoGallery />} />
                <Route path="/gallery/photos/:slug" element={<PhotoGalleryDetail />} />
                <Route path="/gallery/videos/:slug" element={<VideoGalleryDetail />} />
                <Route path="/fanclub" element={<FanclubSignupPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/success" element={<SuccessPage />} />
                <Route path="/cancel" element={<CancelPage />} />
                <Route path="/checkout/pickup" element={<InPersonCheckout />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/shipping-returns" element={<ShippingReturns />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </ErrorBoundary>
          <Analytics />
          <SpeedInsights />
        </AuthProvider>
      </Router>
    </CartProvider>
  );
}
