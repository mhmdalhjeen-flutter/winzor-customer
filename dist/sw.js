/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-2aec9987'], (function (workbox) { 'use strict';

  importScripts("sw-push.js");
  self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
      self.skipWaiting();
    }
  });
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "sw-push.js",
    "revision": "25b08323f6f8dca77707138a74f129ab"
  }, {
    "url": "robots.txt",
    "revision": "35b1cba3b9af1ca66e97c6fa632fb2e5"
  }, {
    "url": "og-image.webp",
    "revision": "bd6885d001ff38062be4666467613fab"
  }, {
    "url": "og-image.png",
    "revision": "978134a3df000f3467fbd58e1e120f90"
  }, {
    "url": "loaderio-fe221eb3bddee201069ee19868541294.txt",
    "revision": "5695f1f2c1ce4ddbfa49fc74fb538840"
  }, {
    "url": "llms.txt",
    "revision": "33091280fe9f2b794bfc0f4211de2930"
  }, {
    "url": "index.html",
    "revision": "5e558750f62aa0b1abe07f11c214e44e"
  }, {
    "url": "clarity-init.js",
    "revision": "8d8574e920e1506d273a71635d09c41d"
  }, {
    "url": "fonts/tajawal/tajawal-latin-700-normal.woff2",
    "revision": "e9c38c1110be8eac901fbe1fa4dff374"
  }, {
    "url": "fonts/tajawal/tajawal-latin-500-normal.woff2",
    "revision": "7256be46335261573e1ab1dc7f6539f0"
  }, {
    "url": "fonts/tajawal/tajawal-latin-400-normal.woff2",
    "revision": "f18eb7346bae415c6367ed0907125227"
  }, {
    "url": "fonts/tajawal/tajawal-arabic-700-normal.woff2",
    "revision": "10367de774c951da6562045f10109cb5"
  }, {
    "url": "fonts/tajawal/tajawal-arabic-500-normal.woff2",
    "revision": "899cfbe65444a0ff90b804c565720260"
  }, {
    "url": "fonts/tajawal/tajawal-arabic-400-normal.woff2",
    "revision": "d595af28c13f0b004eb0a9694d397e61"
  }, {
    "url": "fonts/cairo/cairo-latin-ext-800-normal.woff2",
    "revision": "f7107f98f57f3db48870d07499c0e38e"
  }, {
    "url": "fonts/cairo/cairo-latin-ext-700-normal.woff2",
    "revision": "b68cb00b60986c7ad007282ac56f8588"
  }, {
    "url": "fonts/cairo/cairo-latin-ext-400-normal.woff2",
    "revision": "f1c695aa2d08643df12bd80be9485c35"
  }, {
    "url": "fonts/cairo/cairo-latin-800-normal.woff2",
    "revision": "fac0e1d091bdf57d11e21baa6fc1150c"
  }, {
    "url": "fonts/cairo/cairo-latin-700-normal.woff2",
    "revision": "d9c1daaa984e9dfcd258bcc99f466a29"
  }, {
    "url": "fonts/cairo/cairo-latin-400-normal.woff2",
    "revision": "15d93d350d064bef11fe7f37522bf111"
  }, {
    "url": "fonts/cairo/cairo-arabic-800-normal.woff2",
    "revision": "2117793bf17610fdf8198af132d23e12"
  }, {
    "url": "fonts/cairo/cairo-arabic-700-normal.woff2",
    "revision": "5410fa3f3b91b6d2e3a59c9a7cd45cdc"
  }, {
    "url": "fonts/cairo/cairo-arabic-400-normal.woff2",
    "revision": "c8429fd458d944f37c90d1ffa0ae0887"
  }, {
    "url": "brand/og-share.webp",
    "revision": "9ec1e7f49e40b46e7abc88578749c2ef"
  }, {
    "url": "brand/logo-64.webp",
    "revision": "fdc2c0f2131a79ea0fa67b1b092e6c9d"
  }, {
    "url": "brand/logo-64.png",
    "revision": "8d8c0086ebc2819a1264b051b5de073b"
  }, {
    "url": "brand/logo-512.webp",
    "revision": "c7173d68c9516df792fa25d7db60583a"
  }, {
    "url": "brand/logo-512-maskable.webp",
    "revision": "926d2becd0376a02b57a36cb08a5dddd"
  }, {
    "url": "brand/logo-384.webp",
    "revision": "c4c08845cd56c9d6fd2da47a9c2932d8"
  }, {
    "url": "brand/logo-256.webp",
    "revision": "936b2e65101bd89f186fbf7d4d15ecfb"
  }, {
    "url": "brand/logo-192.webp",
    "revision": "2970f981fed3ccec7a4c360866933ec0"
  }, {
    "url": "brand/logo-192-maskable.webp",
    "revision": "7ac4c65b56d34d8f73e0bbf08ad77af6"
  }, {
    "url": "brand/logo-128.webp",
    "revision": "30c426acfa67eeb869865daea74f911a"
  }, {
    "url": "brand/favicon.png",
    "revision": "c8445308be02ec8c678075297bc47549"
  }, {
    "url": "brand/favicon.ico",
    "revision": "c8445308be02ec8c678075297bc47549"
  }, {
    "url": "brand/404.html",
    "revision": "4b463eb738cd2a293fe6547fb7354300"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/WelcomeDialogHost-BZDKPQ6i.js",
    "revision": null
  }, {
    "url": "assets/WelcomeDialog-BwNV7gvu.js",
    "revision": null
  }, {
    "url": "assets/visitedStores-9UDlswfo.js",
    "revision": null
  }, {
    "url": "assets/VerifyEmail-CWEHhn0o.js",
    "revision": null
  }, {
    "url": "assets/VerifyAccountModal-BmbR5LeD.js",
    "revision": null
  }, {
    "url": "assets/VerificationPromptModal-C1SVgOle.js",
    "revision": null
  }, {
    "url": "assets/verificationGateConfig-BQNXQIkF.js",
    "revision": null
  }, {
    "url": "assets/vendor-swiper-UFsPYt8-.css",
    "revision": null
  }, {
    "url": "assets/vendor-swiper-Bir7FxeJ.js",
    "revision": null
  }, {
    "url": "assets/vendor-react-20mHPUk8.js",
    "revision": null
  }, {
    "url": "assets/vendor-query-Bx6DMzH9.js",
    "revision": null
  }, {
    "url": "assets/vendor-qr-_6pwjKSa.js",
    "revision": null
  }, {
    "url": "assets/vendor-motion-CTRN3gRC.js",
    "revision": null
  }, {
    "url": "assets/vendor-icons-Bkoipfyh.js",
    "revision": null
  }, {
    "url": "assets/vendor-axios-BJ4CnbAv.js",
    "revision": null
  }, {
    "url": "assets/useSocialAuth-DAEYn5MV.js",
    "revision": null
  }, {
    "url": "assets/useRegionTree-Bu1lWpfj.js",
    "revision": null
  }, {
    "url": "assets/UserCenter-Bq6PLGjJ.js",
    "revision": null
  }, {
    "url": "assets/useFeaturedCompetitions-B4RGVbeq.js",
    "revision": null
  }, {
    "url": "assets/useCompetitionsList-DF5zLdnW.js",
    "revision": null
  }, {
    "url": "assets/useCartMutations-BgfKQsIT.js",
    "revision": null
  }, {
    "url": "assets/TreasureChests-CBBy82aX.js",
    "revision": null
  }, {
    "url": "assets/TransferVerificationSection-9Enq1RmL.js",
    "revision": null
  }, {
    "url": "assets/Toast-D8cBCXpw.js",
    "revision": null
  }, {
    "url": "assets/TermsOfService-weOXA4M8.js",
    "revision": null
  }, {
    "url": "assets/StoreRegionSuggestion-C3JImlLS.js",
    "revision": null
  }, {
    "url": "assets/StoreQuickSearch-DN2oOrW1.js",
    "revision": null
  }, {
    "url": "assets/storePaymentHelpers-DqAYk4my.js",
    "revision": null
  }, {
    "url": "assets/StoreDetail-XvY451Ah.js",
    "revision": null
  }, {
    "url": "assets/StoreDetail-DQOsQYNB.css",
    "revision": null
  }, {
    "url": "assets/StarRating-brwd7tRC.js",
    "revision": null
  }, {
    "url": "assets/ShoppingCart-D1Cj0XeR.js",
    "revision": null
  }, {
    "url": "assets/ShoppingCart-Cnk3S224.css",
    "revision": null
  }, {
    "url": "assets/SettingsSheet-D6SAIGg5.js",
    "revision": null
  }, {
    "url": "assets/SettingsSheet-BxAACNsT.css",
    "revision": null
  }, {
    "url": "assets/safeStorage-BRTzaX-4.js",
    "revision": null
  }, {
    "url": "assets/rolldown-runtime-CNC7AqOf.js",
    "revision": null
  }, {
    "url": "assets/ReplaceOrderConfirm--4-MVPeo.js",
    "revision": null
  }, {
    "url": "assets/replacementMath-D1MOZKhQ.js",
    "revision": null
  }, {
    "url": "assets/replacementDraft-B27UJaWw.js",
    "revision": null
  }, {
    "url": "assets/Register-CUXyCF1W.js",
    "revision": null
  }, {
    "url": "assets/referralStorage-BfwYvvzY.js",
    "revision": null
  }, {
    "url": "assets/ReferralCardsModal-o1rdMGLI.js",
    "revision": null
  }, {
    "url": "assets/recentlyViewed-GLpzJRk1.js",
    "revision": null
  }, {
    "url": "assets/queryClient-DV2W2099.js",
    "revision": null
  }, {
    "url": "assets/purchaseMode-B6ihveXs.js",
    "revision": null
  }, {
    "url": "assets/ProductDetail-CLD4xInQ.js",
    "revision": null
  }, {
    "url": "assets/PrivacyPolicy-DwaV444R.js",
    "revision": null
  }, {
    "url": "assets/preload-helper-Czpn1I53.js",
    "revision": null
  }, {
    "url": "assets/PointsProgramStores-DZWgesoa.js",
    "revision": null
  }, {
    "url": "assets/PointsHelpDialog-CDBgcDOc.js",
    "revision": null
  }, {
    "url": "assets/PointsFloatLayer-cHQ5sFG0.js",
    "revision": null
  }, {
    "url": "assets/PointsBalanceModal-DYBk98-C.css",
    "revision": null
  }, {
    "url": "assets/PointsBalanceModal-CX1wOfV_.js",
    "revision": null
  }, {
    "url": "assets/pointsAnimation-DMDqR__h.js",
    "revision": null
  }, {
    "url": "assets/phoneValidation-BEqhrhZq.js",
    "revision": null
  }, {
    "url": "assets/pendingOrdersQueue-B_9QWlqT.js",
    "revision": null
  }, {
    "url": "assets/passwordValidation-CHFwnci6.js",
    "revision": null
  }, {
    "url": "assets/PalestinianPhoneInput-CCdTctbs.js",
    "revision": null
  }, {
    "url": "assets/orderStatus-y4JIn5vg.js",
    "revision": null
  }, {
    "url": "assets/orderService-C1AzxblP.js",
    "revision": null
  }, {
    "url": "assets/OrdersAndDelivery-ohE4WyzN.js",
    "revision": null
  }, {
    "url": "assets/ordersAndDelivery-DIKE8cdx.css",
    "revision": null
  }, {
    "url": "assets/orders-DTLtE5zk.css",
    "revision": null
  }, {
    "url": "assets/OrderReview-CsVpRBxI.js",
    "revision": null
  }, {
    "url": "assets/OrderHistory-5zXVAaSp.js",
    "revision": null
  }, {
    "url": "assets/OrderDetails-DCF80HPl.js",
    "revision": null
  }, {
    "url": "assets/OrderContactButton-Bi86zf0A.js",
    "revision": null
  }, {
    "url": "assets/OnboardingTourHost-Beh6BNz7.js",
    "revision": null
  }, {
    "url": "assets/onboardingSteps-vZQdOI6d.js",
    "revision": null
  }, {
    "url": "assets/OfferReelViewer-BnFP_GKI.js",
    "revision": null
  }, {
    "url": "assets/OfferDetail-BjC2GcU8.js",
    "revision": null
  }, {
    "url": "assets/offerAnalytics-2v79JDsJ.js",
    "revision": null
  }, {
    "url": "assets/Notifications-DFK2-5SK.js",
    "revision": null
  }, {
    "url": "assets/Notifications-Bn0ah4Bs.css",
    "revision": null
  }, {
    "url": "assets/NearbyRegionModal-sJIruW1a.js",
    "revision": null
  }, {
    "url": "assets/MyStorePanel-DeS6Tjy5.js",
    "revision": null
  }, {
    "url": "assets/motionPresets-B5reiEmS.js",
    "revision": null
  }, {
    "url": "assets/ModifyOrder-OED0QOFH.js",
    "revision": null
  }, {
    "url": "assets/modificationPayment-Cw2Yo2kY.js",
    "revision": null
  }, {
    "url": "assets/ModificationOrdersList-COFuN-aO.js",
    "revision": null
  }, {
    "url": "assets/mediaUrl-QhWfV6bJ.js",
    "revision": null
  }, {
    "url": "assets/Marketplace-ZrBzphG-.js",
    "revision": null
  }, {
    "url": "assets/Marketplace-BZuJ-b2V.css",
    "revision": null
  }, {
    "url": "assets/Login-BLDMILLD.js",
    "revision": null
  }, {
    "url": "assets/LegalPageLayout-kCekJ3Yd.js",
    "revision": null
  }, {
    "url": "assets/ItemPurchaseControls-C9v8HHE4.css",
    "revision": null
  }, {
    "url": "assets/ItemPurchaseControls-BsBv0aZy.js",
    "revision": null
  }, {
    "url": "assets/Inventory-CswTS-Gh.js",
    "revision": null
  }, {
    "url": "assets/IntroMarketingContent-BkLgSiSx.js",
    "revision": null
  }, {
    "url": "assets/Intro-Uwx-4rl4.js",
    "revision": null
  }, {
    "url": "assets/index-DI0-79zD.js",
    "revision": null
  }, {
    "url": "assets/index-CNHewvhl.css",
    "revision": null
  }, {
    "url": "assets/imageUpload-TcoBNSEp.js",
    "revision": null
  }, {
    "url": "assets/HorizontalSwipe-BlyCi18V.js",
    "revision": null
  }, {
    "url": "assets/HonorBoard-BnmnvBJc.js",
    "revision": null
  }, {
    "url": "assets/HierarchySelect-DufP-cw_.js",
    "revision": null
  }, {
    "url": "assets/GuestAuthPromptModal-DhnbOVQE.js",
    "revision": null
  }, {
    "url": "assets/giftActivationFlow-BIU6o2vv.js",
    "revision": null
  }, {
    "url": "assets/ForgotPassword-D3p0jweS.js",
    "revision": null
  }, {
    "url": "assets/FloatingCodeButton-BWQjGtqM.js",
    "revision": null
  }, {
    "url": "assets/FloatingActionBars-CCTF-01h.js",
    "revision": null
  }, {
    "url": "assets/FloatingActionBars-B3RJO_xH.css",
    "revision": null
  }, {
    "url": "assets/FeaturedCompetitions-BUx1ZM3Q.js",
    "revision": null
  }, {
    "url": "assets/Favorites-DQn9ibXr.css",
    "revision": null
  }, {
    "url": "assets/Favorites-D-_fEki1.js",
    "revision": null
  }, {
    "url": "assets/Explore-gxlvE7Yi.js",
    "revision": null
  }, {
    "url": "assets/ErrorState-DBOXcZAK.js",
    "revision": null
  }, {
    "url": "assets/EmptyState-DQk2AoK8.js",
    "revision": null
  }, {
    "url": "assets/Draws-D8nmvYfe.js",
    "revision": null
  }, {
    "url": "assets/DigitalPaymentPanel-BxB5O7GR.js",
    "revision": null
  }, {
    "url": "assets/DeliverySuccess-BScSIhfI.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPayment-BDLck8AB.js",
    "revision": null
  }, {
    "url": "assets/DeliveryMethodPicker-C_KYhOyv.js",
    "revision": null
  }, {
    "url": "assets/deliveryDefaultsStorage-BMzwvMhj.js",
    "revision": null
  }, {
    "url": "assets/DeliveryConfirm-C78DICBN.js",
    "revision": null
  }, {
    "url": "assets/delivery-DJw3T1lC.css",
    "revision": null
  }, {
    "url": "assets/DataDeletion-ByyfVI1n.js",
    "revision": null
  }, {
    "url": "assets/currency-C8heqnDp.js",
    "revision": null
  }, {
    "url": "assets/Competitions-DPVV30yw.js",
    "revision": null
  }, {
    "url": "assets/CompetitionDetailDialog-DwkFlxdc.js",
    "revision": null
  }, {
    "url": "assets/CompetitionDetail-BCat0Gx1.js",
    "revision": null
  }, {
    "url": "assets/competitionActions-LoUa2e3j.js",
    "revision": null
  }, {
    "url": "assets/CompactCompetitionCard-hBA146TX.js",
    "revision": null
  }, {
    "url": "assets/CheckoutSelectorCard-BImc8zHj.js",
    "revision": null
  }, {
    "url": "assets/CheckoutPending-BDgfkU5J.js",
    "revision": null
  }, {
    "url": "assets/CheckoutPaymentDetails-Bzrj2ZtZ.js",
    "revision": null
  }, {
    "url": "assets/CheckoutPayment-Bzrj2ZtZ.js",
    "revision": null
  }, {
    "url": "assets/checkoutHelpers-DvW80FIR.js",
    "revision": null
  }, {
    "url": "assets/checkoutConstants-Dgtjinw9.js",
    "revision": null
  }, {
    "url": "assets/checkout-BNJ_Etck.css",
    "revision": null
  }, {
    "url": "assets/Chats-BkpCc23E.css",
    "revision": null
  }, {
    "url": "assets/Chats-BJkDREYE.js",
    "revision": null
  }, {
    "url": "assets/ChangePassword-Ds9A5pvZ.js",
    "revision": null
  }, {
    "url": "assets/categoryTree-Bc8GWQW6.js",
    "revision": null
  }, {
    "url": "assets/categoryDisplay-Dsy06UvY.js",
    "revision": null
  }, {
    "url": "assets/cartActions-CD9jbx97.js",
    "revision": null
  }, {
    "url": "assets/brandAssets-LwbjL2SY.js",
    "revision": null
  }, {
    "url": "assets/BazaarListingCard-CH3T20tG.js",
    "revision": null
  }, {
    "url": "assets/BazaarDetail-DidIdATW.js",
    "revision": null
  }, {
    "url": "assets/axios-c07-7KtF.js",
    "revision": null
  }, {
    "url": "assets/AuthWelcomeEffects-QY2mNtri.js",
    "revision": null
  }, {
    "url": "assets/AuthWelcomeBackground-oTmcpDjh.js",
    "revision": null
  }, {
    "url": "assets/AuthGateContext-C8iZ-QV0.js",
    "revision": null
  }, {
    "url": "assets/AuthContext-ivngJqEq.js",
    "revision": null
  }, {
    "url": "assets/ActiveOrders-D_LhzROs.js",
    "revision": null
  }, {
    "url": "assets/AboutApp-BtGl7jlJ.js",
    "revision": null
  }, {
    "url": "assets/404.html",
    "revision": null
  }, {
    "url": "og-image.webp",
    "revision": "bd6885d001ff38062be4666467613fab"
  }, {
    "url": "robots.txt",
    "revision": "35b1cba3b9af1ca66e97c6fa632fb2e5"
  }, {
    "url": "brand/404.html",
    "revision": "4b463eb738cd2a293fe6547fb7354300"
  }, {
    "url": "brand/favicon.ico",
    "revision": "c8445308be02ec8c678075297bc47549"
  }, {
    "url": "brand/favicon.png",
    "revision": "c8445308be02ec8c678075297bc47549"
  }, {
    "url": "brand/logo-128.webp",
    "revision": "30c426acfa67eeb869865daea74f911a"
  }, {
    "url": "brand/logo-192-maskable.webp",
    "revision": "7ac4c65b56d34d8f73e0bbf08ad77af6"
  }, {
    "url": "brand/logo-192.webp",
    "revision": "2970f981fed3ccec7a4c360866933ec0"
  }, {
    "url": "brand/logo-256.webp",
    "revision": "936b2e65101bd89f186fbf7d4d15ecfb"
  }, {
    "url": "brand/logo-384.webp",
    "revision": "c4c08845cd56c9d6fd2da47a9c2932d8"
  }, {
    "url": "brand/logo-512-maskable.webp",
    "revision": "926d2becd0376a02b57a36cb08a5dddd"
  }, {
    "url": "brand/logo-512.webp",
    "revision": "c7173d68c9516df792fa25d7db60583a"
  }, {
    "url": "brand/logo-64.png",
    "revision": "8d8c0086ebc2819a1264b051b5de073b"
  }, {
    "url": "brand/logo-64.webp",
    "revision": "fdc2c0f2131a79ea0fa67b1b092e6c9d"
  }, {
    "url": "brand/og-share.webp",
    "revision": "9ec1e7f49e40b46e7abc88578749c2ef"
  }, {
    "url": "fonts/cairo/cairo-arabic-400-normal.woff2",
    "revision": "c8429fd458d944f37c90d1ffa0ae0887"
  }, {
    "url": "fonts/cairo/cairo-arabic-700-normal.woff2",
    "revision": "5410fa3f3b91b6d2e3a59c9a7cd45cdc"
  }, {
    "url": "fonts/cairo/cairo-arabic-800-normal.woff2",
    "revision": "2117793bf17610fdf8198af132d23e12"
  }, {
    "url": "fonts/cairo/cairo-latin-400-normal.woff2",
    "revision": "15d93d350d064bef11fe7f37522bf111"
  }, {
    "url": "fonts/cairo/cairo-latin-700-normal.woff2",
    "revision": "d9c1daaa984e9dfcd258bcc99f466a29"
  }, {
    "url": "fonts/cairo/cairo-latin-800-normal.woff2",
    "revision": "fac0e1d091bdf57d11e21baa6fc1150c"
  }, {
    "url": "fonts/cairo/cairo-latin-ext-400-normal.woff2",
    "revision": "f1c695aa2d08643df12bd80be9485c35"
  }, {
    "url": "fonts/cairo/cairo-latin-ext-700-normal.woff2",
    "revision": "b68cb00b60986c7ad007282ac56f8588"
  }, {
    "url": "fonts/cairo/cairo-latin-ext-800-normal.woff2",
    "revision": "f7107f98f57f3db48870d07499c0e38e"
  }, {
    "url": "fonts/tajawal/tajawal-arabic-400-normal.woff2",
    "revision": "d595af28c13f0b004eb0a9694d397e61"
  }, {
    "url": "fonts/tajawal/tajawal-arabic-500-normal.woff2",
    "revision": "899cfbe65444a0ff90b804c565720260"
  }, {
    "url": "fonts/tajawal/tajawal-arabic-700-normal.woff2",
    "revision": "10367de774c951da6562045f10109cb5"
  }, {
    "url": "fonts/tajawal/tajawal-latin-400-normal.woff2",
    "revision": "f18eb7346bae415c6367ed0907125227"
  }, {
    "url": "fonts/tajawal/tajawal-latin-500-normal.woff2",
    "revision": "7256be46335261573e1ab1dc7f6539f0"
  }, {
    "url": "fonts/tajawal/tajawal-latin-700-normal.woff2",
    "revision": "e9c38c1110be8eac901fbe1fa4dff374"
  }, {
    "url": "manifest.webmanifest",
    "revision": "49781a7750ea38e25602ca5cb3cb59ec"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("/index.html")));
  workbox.registerRoute(({
    url,
    sameOrigin
  }) => sameOrigin && /\.(webp|png|svg|ico|woff2?)$/i.test(url.pathname), new workbox.StaleWhileRevalidate({
    "cacheName": "winzor-static-assets",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 80,
      maxAgeSeconds: 2592000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/res\.cloudinary\.com\/.*/i, new workbox.StaleWhileRevalidate({
    "cacheName": "winzor-cloudinary-images",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 200,
      maxAgeSeconds: 2592000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(({
    url,
    request
  }) => {
    if (request.method !== "GET") return false;
    const host = url.hostname;
    if (host !== "winzor.onrender.com" && host !== "localhost" && host !== "127.0.0.1") return false;
    const path = url.pathname;
    return /^\/api\/offers\/reels/.test(path) || /^\/api\/offers\/[^/]+\/?$/.test(path) || /^\/api\/products\/[^/]+\/?$/.test(path) || /^\/api\/categories\/tree/.test(path) || /^\/api\/regions(\/?|$)/.test(path) || /^\/api\/stores\/browse/.test(path) || /^\/api\/stores\/[^/]+\/?$/.test(path) || /^\/api\/bazaar\/?$/.test(path) || /^\/api\/bazaar\/[^/]+\/?$/.test(path) || /^\/api\/competitions(\/featured|\/?$)/.test(path) || /^\/api\/orders\/my/.test(path) || /^\/api\/chats\/?$/.test(path);
  }, new workbox.StaleWhileRevalidate({
    "cacheName": "winzor-api-readonly",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 48,
      maxAgeSeconds: 21600
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(({
    url,
    request
  }) => {
    if (request.method !== "GET") return false;
    const host = url.hostname;
    if (host !== "winzor.onrender.com" && host !== "localhost" && host !== "127.0.0.1") return false;
    return /\/api\/(offers|products|stores)\/[^/]+\/(image|logo|cover)(\/|\?|$)/i.test(url.pathname);
  }, new workbox.CacheFirst({
    "cacheName": "winzor-api-media-images",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 80,
      maxAgeSeconds: 1209600
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(({
    request
  }) => request.destination === "image", new workbox.CacheFirst({
    "cacheName": "winzor-viewed-images",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 60,
      maxAgeSeconds: 604800
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(({
    request
  }) => request.mode === "navigate", new workbox.NetworkFirst({
    "cacheName": "winzor-pages-v3",
    "networkTimeoutSeconds": 4,
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 32,
      maxAgeSeconds: 604800
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
