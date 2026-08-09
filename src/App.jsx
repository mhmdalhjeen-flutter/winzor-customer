import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from "./context/AuthContext";

// Shell on critical path for authenticated Home
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import VerifyBanner from './components/VerifyBanner';
import LightLoadingHint from './shared/LightLoadingHint';
import Home from './pages/Home';
import ProtectedRoute from "./routes/ProtectedRoute";
import Maintenance from './pages/Maintenance';
import useMaintenanceMode from './hooks/useMaintenanceMode';
import { prefetchHomeData } from './lib/prefetchHome';
import BackgroundRefreshHost from './components/cache/BackgroundRefreshHost';
import useBrowserBackGuard from './hooks/useBrowserBackGuard';
import useCartSummary from './hooks/useCartSummary';
import PwaHost from './components/pwa/PwaHost';
import PushSubscriptionHost from './components/pwa/PushSubscriptionHost';
import PwaShortcutHandler from './components/pwa/PwaShortcutHandler';
import GiftActivationHandler from './components/giftActivation/GiftActivationHandler';
import GiftActivationPostFlowHost from './components/giftActivation/GiftActivationPostFlowHost';
import { PwaInstallProvider } from './context/PwaInstallContext';
import NetworkStatusBanner from './components/offline/NetworkStatusBanner';
import OfflineInfoHost from './components/offline/OfflineInfoHost';
import OfflineSyncHost from './components/offline/OfflineSyncHost';
import PendingRequestsCard from './components/offline/PendingRequestsCard';
import StickyOffsetSync from './components/offline/StickyOffsetSync';

// Deferred — must not land in the initial Home JS graph
const NotificationListener = lazy(() => import('./components/NotificationListener'));
const AuthWelcomeEffects = lazy(() => import('./components/auth/AuthWelcomeEffects'));
const WelcomeDialogHost = lazy(() => import('./components/welcome/WelcomeDialogHost'));
const PointsFloatLayer = lazy(() => import('./components/PointsFloatLayer'));
const FloatingCodeButton = lazy(() => import('./components/FloatingCodeButton'));
const OnboardingTourHost = lazy(() => import('./components/onboarding/OnboardingTourHost'));
const Intro = lazy(() => import('./pages/Intro'));
const AboutApp = lazy(() => import('./pages/AboutApp'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ChangePassword = lazy(() => import('./pages/ChangePassword'));
const StoreDetail = lazy(() => import('./pages/StoreDetail'));
const OfferDetail = lazy(() => import('./pages/OfferDetail'));
const StoreQuickSearch = lazy(() => import('./pages/StoreQuickSearch'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const Draws = lazy(() => import('./pages/Draws'));
const UserCenter = lazy(() => import('./pages/UserCenter'));
const TreasureChests = lazy(() => import('./pages/TreasureChests'));
const HonorBoard = lazy(() => import('./pages/HonorBoard'));
const Inventory = lazy(() => import('./pages/Inventory'));
const Explore = lazy(() => import('./pages/Explore'));
const PointsProgramStores = lazy(() => import('./pages/PointsProgramStores'));
const Marketplace = lazy(() => import('./pages/Marketplace'));
const BazaarDetail = lazy(() => import('./pages/BazaarDetail'));
const Chats = lazy(() => import('./pages/Chats'));
const Favorites = lazy(() => import('./pages/Favorites'));
const ActiveOrders = lazy(() => import('./pages/ActiveOrders'));
const OrdersAndDelivery = lazy(() => import('./pages/OrdersAndDelivery'));
const ModificationOrdersList = lazy(() => import('./pages/ModificationOrdersList'));
const ShoppingCart = lazy(() => import('./pages/ShoppingCart'));
const OrderReview = lazy(() => import('./pages/checkout/OrderReview'));
const CheckoutPayment = lazy(() => import('./pages/checkout/CheckoutPayment'));
const CheckoutPaymentDetails = lazy(() => import('./pages/checkout/CheckoutPaymentDetails'));
const CheckoutPending = lazy(() => import('./pages/checkout/CheckoutPending'));
const OrderHistory = lazy(() => import('./pages/OrderHistory'));
const OrderDetails = lazy(() => import('./pages/OrderDetails'));
const ModifyOrder = lazy(() => import('./pages/ModifyOrder'));
const ReplaceOrderConfirm = lazy(() => import('./pages/ReplaceOrderConfirm'));
const Notifications = lazy(() => import('./pages/Notifications'));
const DeliveryConfirm = lazy(() => import('./pages/delivery/DeliveryConfirm'));
const DeliveryPayment = lazy(() => import('./pages/delivery/DeliveryPayment'));
const DeliverySuccess = lazy(() => import('./pages/delivery/DeliverySuccess'));
const FloatingActionBars = lazy(() => import('./components/FloatingActionBars'));
const CompetitionDetail = lazy(() => import('./pages/CompetitionDetail'));
const Competitions = lazy(() => import('./pages/Competitions'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const TermsOfService = lazy(() => import('./pages/TermsOfService'));
const DataDeletion = lazy(() => import('./pages/DataDeletion'));

const LazyPage = ({ children }) => (
  <Suspense fallback={<LightLoadingHint />}>{children}</Suspense>
);

const AUTH_SHELL_ROUTES = ['/login', '/register', '/intro', '/forgot-password'];

function AppShell() {
  const { isAuth } = useAuth();
  const location = useLocation();
  useBrowserBackGuard(isAuth);
  const isAuthShell = AUTH_SHELL_ROUTES.some(
    (path) => location.pathname === path || location.pathname.startsWith(`${path}/`)
  );
  const showAppChrome = isAuth || !isAuthShell;

  const [offerViewerOpen, setOfferViewerOpen] = useState(
    () => typeof document !== 'undefined' && document.body.classList.contains('offer-viewer-open')
  );
  const [pointsGuideOpen, setPointsGuideOpen] = useState(
    () => typeof document !== 'undefined' && document.body.classList.contains('points-guide-open')
  );

  const [deferChrome, setDeferChrome] = useState(false);

  useEffect(() => {
    let idleId;
    let timeoutId;
    const enable = () => setDeferChrome(true);
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(enable, { timeout: 1500 });
    } else {
      timeoutId = window.setTimeout(enable, 300);
    }
    return () => {
      if (idleId != null && window.cancelIdleCallback) window.cancelIdleCallback(idleId);
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, []);

  useEffect(() => {
    const sync = () => {
      setOfferViewerOpen(document.body.classList.contains('offer-viewer-open'));
      setPointsGuideOpen(document.body.classList.contains('points-guide-open'));
    };
    const obs = new MutationObserver(sync);
    obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    sync();
    return () => obs.disconnect();
  }, []);

  const hideOverlayChrome = offerViewerOpen || pointsGuideOpen;
  const isBrowseShell = location.pathname === '/' || location.pathname === '/explore';
  const isStoreDetailPage = /^\/(?:store|stores)\/[^/]+$/.test(location.pathname);
  const hideBottomNav = hideOverlayChrome
    || location.pathname === '/stores/search'
    || location.pathname.startsWith('/delivery/')
    || location.pathname.startsWith('/checkout/');
  const hideCartBar = hideOverlayChrome;
  const showFloatingActions = !offerViewerOpen
    && (location.pathname === '/' || location.pathname === '/explore');

  useCartSummary({ enabled: deferChrome });

  // Home data is warmed in the background; no screen ever waits on it.
  useEffect(() => {
    if (!deferChrome) return;
    prefetchHomeData().catch(() => {});
  }, [deferChrome]);

  return (
    <>
      {deferChrome && (
        <Suspense fallback={null}>
          <AuthWelcomeEffects />
          {isAuth && <WelcomeDialogHost />}
        </Suspense>
      )}
      {isAuth && deferChrome && (
        <Suspense fallback={null}>
          <NotificationListener />
        </Suspense>
      )}
      {isAuth && deferChrome && <PushSubscriptionHost />}
      {deferChrome && <BackgroundRefreshHost />}
      {deferChrome && <OfflineSyncHost />}
      {deferChrome && <OfflineInfoHost />}
      {isAuth && (
        <Suspense fallback={null}>
          <PointsFloatLayer />
        </Suspense>
      )}
      <div className="flex flex-col min-h-screen bg-[#f7f5f2] text-right font-body" dir="rtl">
        
        {/* الهيدر — يظهر للزوار على الصفحات العامة (استكشاف، متجر...) */}
        {showAppChrome && !hideOverlayChrome && <Header />}
        {showAppChrome && !hideOverlayChrome && <NetworkStatusBanner />}
        {showAppChrome && !hideOverlayChrome && <StickyOffsetSync />}

        <main
          className={`flex-grow w-full max-w-screen-xl mx-auto ${
            showAppChrome && !hideOverlayChrome
              ? isStoreDetailPage
                ? 'px-0 pt-0 pb-[calc(5.1rem+env(safe-area-inset-bottom,0px))] md:pb-8'
                : isBrowseShell
                  ? 'px-0 pt-1 pb-[calc(5.1rem+env(safe-area-inset-bottom,0px))] md:pb-8'
                  : 'px-4 pt-3 pb-[calc(5.1rem+env(safe-area-inset-bottom,0px))] md:pb-8'
              : ''
          }`}
        >
          {isAuth && <VerifyBanner />}
          {showAppChrome && !hideOverlayChrome && (
            <div className="pending-requests-slot">
              <PendingRequestsCard />
            </div>
          )}
          <Routes>
            {/* التوجيه الأساسي */}
            <Route path="/" element={<Home />} />

            <Route path="/intro" element={<LazyPage><Intro /></LazyPage>} />
            <Route path="/about" element={<LazyPage><AboutApp /></LazyPage>} />
            <Route path="/login" element={!isAuth ? <LazyPage><Login /></LazyPage> : <Navigate to="/" />} />
            <Route path="/register" element={!isAuth ? <LazyPage><Register /></LazyPage> : <Navigate to="/" />} />
            <Route path="/verify-email" element={<LazyPage><VerifyEmail /></LazyPage>} />
            <Route path="/forgot-password" element={!isAuth ? <LazyPage><ForgotPassword /></LazyPage> : <Navigate to="/" />} />

            {/* صفحات قانونية عامة — مطلوبة لـ Meta / Facebook Login */}
            <Route path="/privacy" element={<LazyPage><PrivacyPolicy /></LazyPage>} />
            <Route path="/terms" element={<LazyPage><TermsOfService /></LazyPage>} />
            <Route path="/data-deletion" element={<LazyPage><DataDeletion /></LazyPage>} />
            
            <Route path="/explore" element={<LazyPage><Explore /></LazyPage>} />
            <Route path="/stores/points" element={<LazyPage><PointsProgramStores /></LazyPage>} />
            <Route path="/stores/points-program" element={<Navigate to="/stores/points" replace />} />
            <Route path="/stores/search" element={<LazyPage><StoreQuickSearch /></LazyPage>} />
            <Route path="/product/:id" element={<LazyPage><ProductDetail /></LazyPage>} />
            <Route path="/marketplace" element={<LazyPage><Marketplace /></LazyPage>} />
            <Route path="/marketplace/:id" element={<LazyPage><BazaarDetail /></LazyPage>} />
            <Route path="/store/:id" element={<LazyPage><StoreDetail /></LazyPage>} />
            <Route path="/stores/:id" element={<LazyPage><StoreDetail /></LazyPage>} />
            <Route path="/offer/:id" element={<LazyPage><OfferDetail /></LazyPage>} />

            {/* المسارات المحمية */}
            <Route path="/draws" element={<LazyPage><Draws /></LazyPage>} />
            <Route path="/chests" element={<LazyPage><TreasureChests /></LazyPage>} />
            <Route path="/honor" element={<LazyPage><HonorBoard /></LazyPage>} />
            <Route path="/inventory" element={<ProtectedRoute><LazyPage><Inventory /></LazyPage></ProtectedRoute>} />
            <Route path="/center" element={<LazyPage><UserCenter /></LazyPage>} />
            <Route path="/change-password" element={<ProtectedRoute><LazyPage><ChangePassword /></LazyPage></ProtectedRoute>} />
            <Route path="/profile" element={<Navigate to="/center" replace />} />
            <Route path="/wallet" element={<Navigate to="/center" replace />} />
            <Route path="/personalization" element={<Navigate to="/center" replace />} />
            <Route path="/favorites" element={<ProtectedRoute><LazyPage><Favorites /></LazyPage></ProtectedRoute>} />
            <Route path="/orders-delivery" element={<ProtectedRoute><LazyPage><OrdersAndDelivery /></LazyPage></ProtectedRoute>} />
            <Route path="/orders/modifications" element={<ProtectedRoute><LazyPage><ModificationOrdersList /></LazyPage></ProtectedRoute>} />
            <Route path="/orders" element={<ProtectedRoute><Navigate to="/orders-delivery" replace /></ProtectedRoute>} />
            <Route path="/orders/history" element={<ProtectedRoute><Navigate to="/orders-delivery?tab=history" replace /></ProtectedRoute>} />
            <Route path="/orders/:orderId/modify" element={<ProtectedRoute><LazyPage><ModifyOrder /></LazyPage></ProtectedRoute>} />
            <Route path="/orders/:orderId/replace" element={<ProtectedRoute><LazyPage><ReplaceOrderConfirm /></LazyPage></ProtectedRoute>} />
            <Route path="/orders/:orderId" element={<ProtectedRoute><LazyPage><OrderDetails /></LazyPage></ProtectedRoute>} />
            <Route path="/cart" element={<LazyPage><ShoppingCart /></LazyPage>} />
            <Route path="/checkout/review/:storeId" element={<LazyPage><OrderReview /></LazyPage>} />
            <Route path="/checkout/payment/:storeId" element={<ProtectedRoute><LazyPage><CheckoutPayment /></LazyPage></ProtectedRoute>} />
            <Route path="/checkout/payment/:storeId/details" element={<ProtectedRoute><LazyPage><CheckoutPaymentDetails /></LazyPage></ProtectedRoute>} />
            <Route path="/checkout/pending" element={<ProtectedRoute><LazyPage><CheckoutPending /></LazyPage></ProtectedRoute>} />
            <Route path="/delivery/confirm" element={<ProtectedRoute><LazyPage><DeliveryConfirm /></LazyPage></ProtectedRoute>} />
            <Route path="/delivery/payment" element={<ProtectedRoute><LazyPage><DeliveryPayment /></LazyPage></ProtectedRoute>} />
            <Route path="/delivery/success" element={<ProtectedRoute><LazyPage><DeliverySuccess /></LazyPage></ProtectedRoute>} />
            <Route path="/notifications" element={<ProtectedRoute><LazyPage><Notifications /></LazyPage></ProtectedRoute>} />
            <Route path="/competitions" element={<LazyPage><Competitions /></LazyPage>} />
            <Route path="/competitions/:id" element={<LazyPage><CompetitionDetail /></LazyPage>} />
            <Route path="/chat" element={<ProtectedRoute><LazyPage><Chats /></LazyPage></ProtectedRoute>} />
            <Route path="/chat/:convId" element={<ProtectedRoute><LazyPage><Chats /></LazyPage></ProtectedRoute>} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>

        {showFloatingActions && (
          <Suspense fallback={null}>
            <FloatingCodeButton />
          </Suspense>
        )}
        
        {/* شريط التنقل السفلي */}
        {showAppChrome && !hideBottomNav && <BottomNav />}
        {deferChrome && (
          <Suspense fallback={null}>
            <FloatingActionBars hidden={hideCartBar} />
          </Suspense>
        )}
      </div>
      {isAuth && deferChrome && !hideOverlayChrome && (
        <Suspense fallback={null}>
          <OnboardingTourHost enabled={!offerViewerOpen && !pointsGuideOpen} />
        </Suspense>
      )}
      <PwaHost />
    </>
  );
}

function App() {
  const { maintenance } = useMaintenanceMode();

  if (maintenance.enabled) {
    return (
      <Routes>
        <Route path="/maintenance" element={<Maintenance message={maintenance.message} />} />
        <Route path="*" element={<Navigate to="/maintenance" replace />} />
      </Routes>
    );
  }

  return (
    <PwaInstallProvider>
      <AppShell />
      <PwaShortcutHandler />
      <GiftActivationHandler />
      <GiftActivationPostFlowHost />
    </PwaInstallProvider>
  );
}

export default App;
