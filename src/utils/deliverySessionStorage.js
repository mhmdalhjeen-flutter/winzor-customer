const SESSION_KEY = 'winzor_delivery_session';
const INFO_DISMISSED_KEY = 'winzor_delivery_info_dismissed';

function readJson(key, fallback) {
  try {
    // Prefer localStorage (persists like the cart); fall back to legacy sessionStorage.
    const raw = localStorage.getItem(key) ?? sessionStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    if (value == null) {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(value));
      // Drop legacy sessionStorage copy so close/reopen uses localStorage only.
      sessionStorage.removeItem(key);
    }
  } catch {
    /* storage unavailable */
  }
}

export function loadDeliverySession() {
  return readJson(SESSION_KEY, null);
}

export function saveDeliverySession(session) {
  writeJson(SESSION_KEY, session);
}

export function clearDeliverySession() {
  writeJson(SESSION_KEY, null);
}

/**
 * Give the open trip the real order id for a stop that was confirmed offline.
 * Called from the sync queue, which has no access to React state.
 * @returns {boolean} whether a stop was updated
 */
export function resolveSessionOrderId(pendingOpId, orderId) {
  if (!pendingOpId || !orderId) return false;

  const session = loadDeliverySession();
  const orders = session?.orders;
  if (!Array.isArray(orders)) return false;

  let changed = false;
  const next = orders.map((order) => {
    if (order.pendingOpId !== pendingOpId || order.orderId) return order;
    changed = true;
    return { ...order, orderId: String(orderId), pendingOpId: null };
  });

  if (changed) saveDeliverySession({ ...session, orders: next });
  return changed;
}

export function isDeliveryInfoDismissed() {
  try {
    return localStorage.getItem(INFO_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setDeliveryInfoDismissed(dismissed) {
  try {
    if (dismissed) {
      localStorage.setItem(INFO_DISMISSED_KEY, '1');
    } else {
      localStorage.removeItem(INFO_DISMISSED_KEY);
    }
  } catch {
    /* storage unavailable */
  }
}

export function createDeliverySessionId() {
  return `ds_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
