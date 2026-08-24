/* eslint-disable no-restricted-globals */
/**
 * Web Push handlers for the customer PWA.
 * Loaded into the Workbox-generated service worker via importScripts.
 * Must work with zero open clients (closed PWA / closed tab).
 */

const DEFAULT_ICON = '/brand/logo-64.png?v=10';
// Android uses `badge` as the small shade/status-bar icon and tints non-transparent
// pixels white. The full-color logo becomes a white square; use a silhouette PNG.
const DEFAULT_BADGE = '/brand/notification-badge.png?v=10';
const DEFAULT_TITLE = 'Win Gold';
const DEFAULT_URL = '/notifications';

function parsePushPayload(event) {
  if (!event.data) {
    return { title: DEFAULT_TITLE, body: '', icon: DEFAULT_ICON, url: DEFAULT_URL, data: {} };
  }

  try {
    const payload = event.data.json();
    const data = payload.data && typeof payload.data === 'object' ? payload.data : {};
    const type = payload.type || data.type || '';
    return {
      title: payload.title || DEFAULT_TITLE,
      body: payload.body || '',
      icon: payload.icon || DEFAULT_ICON,
      url: payload.url || data.url || DEFAULT_URL,
      type,
      notificationId: payload.notificationId || data.notificationId || '',
      data: { ...data, type: type || data.type || '' },
    };
  } catch {
    const text = event.data.text ? event.data.text() : '';
    return {
      title: DEFAULT_TITLE,
      body: text || '',
      icon: DEFAULT_ICON,
      url: DEFAULT_URL,
      data: {},
    };
  }
}

function resolveAppUrl(path) {
  try {
    return new URL(path || DEFAULT_URL, self.location.origin).href;
  } catch {
    return new URL(DEFAULT_URL, self.location.origin).href;
  }
}

function resolveCustomerDeepLink(data = {}) {
  if (typeof data.url === 'string' && data.url.startsWith('/')) {
    return data.url;
  }

  const {
    type,
    offerId,
    orderId,
    competitionId,
    listingId,
    deliverySessionId,
    productId,
    storeId,
  } = data;

  switch (type) {
    case 'order_confirmed':
    case 'order_delivered':
    case 'order_modification_resolved':
      if (orderId) return `/orders/${orderId}`;
      return '/orders';
    case 'order_rejected':
    case 'order_point_gift':
      return '/orders';
    case 'order_modification_requested':
    case 'payment_method_change_requested':
    case 'payment_data_review_requested':
      if (orderId) return `/orders/${orderId}/modify`;
      return '/orders';
    case 'offer_expired':
    case 'offer_expiring':
    case 'offer_renewed':
      if (offerId) return `/offer/${offerId}`;
      break;
    case 'competition_draw':
      if (competitionId) return `/competitions/${competitionId}`;
      return '/competitions';
    case 'bazaar_listing_approved':
    case 'bazaar_listing_rejected':
    case 'bazaar_listing_expired':
    case 'bazaar_renewal_prompt':
      if (listingId) return `/marketplace/${listingId}`;
      return '/marketplace';
    case 'referral_batch':
      return '/center';
    case 'store_new_product':
      if (data.productId) return `/product/${data.productId}`;
      if (data.storeId) return `/store/${data.storeId}`;
      return '/notifications';
    case 'store_new_offer':
      if (data.offerId) return `/offer/${data.offerId}`;
      if (data.storeId) return `/store/${data.storeId}`;
      return '/notifications';
    case 'push_test':
      return '/notifications';
    case 'delivery_session_created':
    case 'delivery_waiting_stores':
    case 'delivery_ready_for_pickup':
    case 'delivery_driver_assigned':
    case 'delivery_on_the_way':
    case 'delivery_completed':
    case 'delivery_rejected':
    case 'delivery_cancelled':
      if (deliverySessionId) return `/delivery/confirm?session=${deliverySessionId}`;
      return '/orders';
    default:
      break;
  }

  if (orderId) return `/orders/${orderId}`;
  return DEFAULT_URL;
}

self.addEventListener('push', (event) => {
  const payload = parsePushPayload(event);
  const deepLink = resolveCustomerDeepLink({
    ...payload.data,
    url: payload.url || payload.data?.url,
  });
  const targetUrl = resolveAppUrl(deepLink);

  event.waitUntil(
    (async () => {
      await self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: payload.icon || DEFAULT_ICON,
        badge: DEFAULT_BADGE,
        dir: 'rtl',
        lang: 'ar',
        tag: payload.notificationId || payload.data?.notificationId || payload.type || 'wingold',
        renotify: true,
        data: {
          ...payload.data,
          type: payload.type || payload.data?.type || '',
          notificationId: payload.notificationId || payload.data?.notificationId || '',
          url: targetUrl,
        },
      });

      // Optional in-app toast when a client is open — not required for closed PWA delivery.
      try {
        const clientList = await clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        clientList.forEach((client) => {
          client.postMessage({
            type: 'PUSH_NOTIFICATION',
            notification: {
              id: payload.notificationId || payload.data?.notificationId || `push-${Date.now()}`,
              type: payload.type || payload.data?.type || 'info',
              title: payload.title,
              body: payload.body,
              data: payload.data || {},
            },
          });
        });
      } catch {
        /* non-fatal */
      }
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const targetUrl = resolveAppUrl(
    resolveCustomerDeepLink(event.notification.data || {}),
  );

  event.waitUntil(
    (async () => {
      const windowClients = await clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of windowClients) {
        if (!client.url.startsWith(self.location.origin)) continue;
        if ('focus' in client) {
          await client.focus();
        }
        if ('navigate' in client) {
          try {
            await client.navigate(targetUrl);
            return;
          } catch {
            /* fall through to openWindow */
          }
        }
        return;
      }

      if (clients.openWindow) {
        await clients.openWindow(targetUrl);
      }
    })(),
  );
});
