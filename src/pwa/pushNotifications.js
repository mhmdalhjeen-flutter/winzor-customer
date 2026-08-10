import api from '../api/axios';

const SUBSCRIPTION_STATUS_KEY = 'winzor-push-subscribed-v1';
const PERMISSION_PROMPTED_KEY = 'winzor-push-permission-prompted-v1';

function isDebugEnabled() {
  try {
    return import.meta.env.DEV || localStorage.getItem('winzor-push-debug') === '1';
  } catch {
    return false;
  }
}

/** Safe client-side diagnostics — never logs subscription keys or endpoints. */
export function logPushDiagnostic(event, details = {}) {
  const payload = { event, ...details };
  if (details.ok === false || details.level === 'error') {
    console.warn('[WinGold Push]', payload);
    return;
  }
  if (isDebugEnabled()) {
    console.info('[WinGold Push]', payload);
  }
}

export function isPushSupported() {
  return (
    typeof window !== 'undefined'
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window
  );
}

function getSubscriptionStatus() {
  return localStorage.getItem(SUBSCRIPTION_STATUS_KEY) === '1';
}

function setSubscriptionStatus(active) {
  if (active) {
    localStorage.setItem(SUBSCRIPTION_STATUS_KEY, '1');
  } else {
    localStorage.removeItem(SUBSCRIPTION_STATUS_KEY);
  }
}

function markPermissionPrompted() {
  try {
    localStorage.setItem(PERMISSION_PROMPTED_KEY, '1');
  } catch {
    /* ignore */
  }
}

function wasPermissionPrompted() {
  try {
    return localStorage.getItem(PERMISSION_PROMPTED_KEY) === '1';
  } catch {
    return false;
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function fetchVapidPublicKey() {
  const { data } = await api.get('/notifications/push/public-key');
  if (!data?.publicKey) {
    logPushDiagnostic('vapid_public_key_missing', {
      ok: false,
      configured: data?.configured === false,
      status: data?.message || 'missing_public_key',
    });
    return null;
  }
  return data.publicKey;
}

export async function requestNotificationPermission() {
  if (!isPushSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  if (wasPermissionPrompted()) return Notification.permission;
  markPermissionPrompted();
  return Notification.requestPermission();
}

async function syncSubscriptionWithBackend(subscription) {
  await api.post('/notifications/push/subscribe', {
    app: 'customer',
    platform: 'web',
    subscription: subscription.toJSON(),
  });
  setSubscriptionStatus(true);
}

export async function subscribeToPush({ forceResync = false } = {}) {
  if (!isPushSupported()) {
    logPushDiagnostic('unsupported', { ok: false, level: 'error' });
    return { ok: false, reason: 'unsupported' };
  }
  if (!localStorage.getItem('token')) {
    logPushDiagnostic('not_authenticated', { ok: false, level: 'error' });
    return { ok: false, reason: 'not_authenticated' };
  }
  if (Notification.permission === 'denied') {
    logPushDiagnostic('permission_denied', { ok: false, level: 'error' });
    return { ok: false, reason: 'denied' };
  }

  let registration;
  try {
    registration = await navigator.serviceWorker.ready;
  } catch (err) {
    logPushDiagnostic('service_worker_not_ready', {
      ok: false,
      level: 'error',
      message: err?.message || 'service_worker_not_ready',
    });
    return { ok: false, reason: 'service_worker_not_ready' };
  }

  if (!forceResync && getSubscriptionStatus()) {
    const existing = await registration.pushManager.getSubscription();
    if (existing) {
      try {
        await syncSubscriptionWithBackend(existing);
        logPushDiagnostic('subscription_resynced', { ok: true, mode: 'existing_browser_subscription' });
        return { ok: true, synced: true, reason: 'resynced_existing' };
      } catch (err) {
        logPushDiagnostic('backend_sync_failed', {
          ok: false,
          level: 'error',
          message: err?.response?.data?.message || err?.message || 'sync_failed',
        });
        setSubscriptionStatus(false);
      }
    } else {
      setSubscriptionStatus(false);
    }
  }

  const permission = Notification.permission === 'granted'
    ? 'granted'
    : await requestNotificationPermission();

  if (permission !== 'granted') {
    logPushDiagnostic('permission_not_granted', {
      ok: false,
      level: 'error',
      permission,
    });
    return { ok: false, reason: permission };
  }

  let publicKey;
  try {
    publicKey = await fetchVapidPublicKey();
  } catch (err) {
    logPushDiagnostic('vapid_fetch_failed', {
      ok: false,
      level: 'error',
      message: err?.response?.data?.message || err?.message || 'vapid_fetch_failed',
      status: err?.response?.status,
    });
    return { ok: false, reason: 'vapid_unavailable' };
  }

  if (!publicKey) {
    return { ok: false, reason: 'vapid_unavailable' };
  }

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    try {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      logPushDiagnostic('browser_subscribed', { ok: true });
    } catch (err) {
      logPushDiagnostic('browser_subscribe_failed', {
        ok: false,
        level: 'error',
        message: err?.message || 'subscribe_failed',
      });
      return { ok: false, reason: 'subscribe_failed' };
    }
  }

  try {
    await syncSubscriptionWithBackend(subscription);
    logPushDiagnostic('subscription_saved', { ok: true });
    return { ok: true };
  } catch (err) {
    setSubscriptionStatus(false);
    logPushDiagnostic('backend_subscribe_failed', {
      ok: false,
      level: 'error',
      message: err?.response?.data?.message || err?.message || 'backend_subscribe_failed',
      status: err?.response?.status,
    });
    return { ok: false, reason: 'backend_subscribe_failed' };
  }
}

export async function unsubscribeFromPush() {
  if (!isPushSupported()) {
    return { ok: false, reason: 'unsupported' };
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      const endpoint = subscription.endpoint;
      try {
        await api.post('/notifications/push/unsubscribe', {
          subscription: { endpoint },
        });
      } catch {
        /* best-effort server cleanup */
      }
      await subscription.unsubscribe();
    }
  } catch (err) {
    logPushDiagnostic('unsubscribe_failed', {
      ok: false,
      level: 'error',
      message: err?.message || 'unsubscribe_failed',
    });
  }

  setSubscriptionStatus(false);
  return { ok: true };
}

export async function getPushDiagnostics() {
  if (!isPushSupported()) {
    return { supported: false };
  }

  let registration = null;
  let browserSubscription = false;
  try {
    registration = await navigator.serviceWorker.ready;
    browserSubscription = Boolean(await registration.pushManager.getSubscription());
  } catch {
    /* ignore */
  }

  return {
    supported: true,
    permission: Notification.permission,
    localStatus: getSubscriptionStatus(),
    browserSubscription,
    serviceWorkerScope: registration?.scope || null,
    serviceWorkerScript: registration?.active?.scriptURL || null,
  };
}
