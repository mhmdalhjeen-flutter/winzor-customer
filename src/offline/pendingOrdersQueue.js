import { get, set } from 'idb-keyval';
import {
  submitStoreOrder,
  submitAllOrders,
  buildVerificationEntriesFromConfirm,
  buildVerificationEntriesFromCheckout,
} from '../utils/checkoutActions';
import { isBrowserOnline } from './networkStatus';

const QUEUE_KEY = 'winzor-pending-orders-v1';
const CHANGE_EVENT = 'winzor-pending-orders-changed';
const SYNC_EVENT = 'winzor-pending-orders-sync';

export const PENDING_ORDER_STATUS = {
  WAITING: 'waiting',
  UPLOADING: 'uploading',
  FAILED: 'failed',
};

function notifyChanged() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

function notifySync(detail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail }));
}

export function subscribePendingOrders(listener) {
  if (typeof window === 'undefined') return () => {};
  const handler = () => listener();
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}

export function subscribePendingOrdersSync(listener) {
  if (typeof window === 'undefined') return () => {};
  const handler = (event) => listener(event.detail || {});
  window.addEventListener(SYNC_EVENT, handler);
  return () => window.removeEventListener(SYNC_EVENT, handler);
}

async function readQueue() {
  try {
    const list = await get(QUEUE_KEY);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function writeQueue(list) {
  await set(QUEUE_KEY, Array.isArray(list) ? list : []);
  notifyChanged();
}

function createId() {
  return `po_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function sortByCreatedAt(list) {
  return [...list].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

function storeNamesFromEntry(entry) {
  if (entry?.storeName) return [entry.storeName];
  const fromContainers = (entry?.containers || [])
    .map((c) => c.storeName)
    .filter(Boolean);
  if (fromContainers.length) return [...new Set(fromContainers)];
  return [];
}

/**
 * Enqueue a complete offline order payload for later sync.
 */
export async function enqueuePendingOrder(entry) {
  const item = {
    id: createId(),
    createdAt: Date.now(),
    status: PENDING_ORDER_STATUS.WAITING,
    attempts: 0,
    lastError: null,
    lastAttemptAt: null,
    ...entry,
  };
  const queue = await readQueue();
  queue.push(item);
  await writeQueue(queue);
  return item;
}

export async function getPendingOrders() {
  return sortByCreatedAt(await readQueue());
}

export async function getPendingOrdersCount() {
  const queue = await readQueue();
  return queue.length;
}

export async function removePendingOrder(id) {
  const queue = await readQueue();
  const next = queue.filter((item) => item.id !== id);
  await writeQueue(next);
  return queue.length - next.length;
}

export async function updatePendingOrder(id, patch) {
  const queue = await readQueue();
  let found = false;
  const next = queue.map((item) => {
    if (item.id !== id) return item;
    found = true;
    return { ...item, ...patch };
  });
  if (found) await writeQueue(next);
  return found;
}

async function submitQueuedItem(item) {
  let data;
  let verificationCodes = [];

  if (item.mode === 'all') {
    data = await submitAllOrders();
    verificationCodes = buildVerificationEntriesFromCheckout(
      data,
      item.containers || [],
    );
  } else {
    if (!item.storeId) {
      throw new Error('missing_store_id');
    }
    data = await submitStoreOrder(item.storeId, item.draft || {});
    verificationCodes = buildVerificationEntriesFromConfirm(
      data,
      item.storeName || null,
    );
  }

  return { data, verificationCodes };
}

/**
 * Upload a single queued order. Removes it only on success.
 */
export async function uploadPendingOrder(id) {
  if (!isBrowserOnline()) {
    return {
      ok: false,
      offline: true,
      error: 'offline',
      entry: null,
    };
  }

  const queue = sortByCreatedAt(await readQueue());
  const item = queue.find((entry) => entry.id === id);
  if (!item) {
    return { ok: false, missing: true, error: 'not_found', entry: null };
  }

  await updatePendingOrder(id, {
    status: PENDING_ORDER_STATUS.UPLOADING,
    lastAttemptAt: Date.now(),
    lastError: null,
  });
  notifySync({ state: 'uploading', id });

  try {
    const { data, verificationCodes } = await submitQueuedItem(item);
    await removePendingOrder(id);
    notifySync({ state: 'success', id });
    return {
      ok: true,
      id,
      data,
      verificationCodes,
      entry: item,
      storeNames: storeNamesFromEntry(item),
    };
  } catch (err) {
    const message = err?.response?.data?.message || err?.message || 'sync_failed';
    await updatePendingOrder(id, {
      status: PENDING_ORDER_STATUS.FAILED,
      attempts: (item.attempts || 0) + 1,
      lastError: message,
      lastAttemptAt: Date.now(),
    });
    notifySync({ state: 'failed', id, error: message });
    return {
      ok: false,
      id,
      error: message,
      entry: { ...item, status: PENDING_ORDER_STATUS.FAILED, lastError: message },
      storeNames: storeNamesFromEntry(item),
    };
  }
}

/**
 * Flush pending orders oldest-first. Failed items stay in the queue.
 */
export async function flushPendingOrders() {
  const queue = sortByCreatedAt(await readQueue());
  if (!queue.length) {
    return { sent: 0, failed: 0, results: [] };
  }

  if (!isBrowserOnline()) {
    return {
      sent: 0,
      failed: queue.length,
      offline: true,
      results: queue.map((entry) => ({ id: entry.id, ok: false, offline: true, entry })),
    };
  }

  notifySync({ state: 'flush-start', count: queue.length });

  const results = [];
  let sent = 0;
  let failed = 0;

  for (const item of queue) {
    // Re-read in case the user cancelled an item mid-flush.
    const latest = (await readQueue()).find((entry) => entry.id === item.id);
    if (!latest) continue;

    const result = await uploadPendingOrder(item.id);
    results.push(result);
    if (result.ok) sent += 1;
    else failed += 1;

    if (!isBrowserOnline()) {
      // Stop early; remaining stay waiting/failed for next reconnect.
      break;
    }
  }

  notifySync({ state: 'flush-done', sent, failed });
  return { sent, failed, results };
}

export function getPendingOrderStoreLabel(entry) {
  const names = storeNamesFromEntry(entry);
  if (!names.length) return 'متجر';
  if (names.length === 1) return names[0];
  return `${names[0]} +${names.length - 1}`;
}

export function formatPendingOrderTime(createdAt) {
  if (!createdAt) return '';
  try {
    return new Intl.DateTimeFormat('ar', {
      hour: '2-digit',
      minute: '2-digit',
      day: 'numeric',
      month: 'short',
    }).format(new Date(createdAt));
  } catch {
    return new Date(createdAt).toLocaleString('ar');
  }
}

export function getPendingOrderStatusLabel(entry, { online = true } = {}) {
  const status = entry?.status || PENDING_ORDER_STATUS.WAITING;
  if (status === PENDING_ORDER_STATUS.UPLOADING) return 'جاري الرفع...';
  if (status === PENDING_ORDER_STATUS.FAILED) {
    return 'فشل الرفع، سيتم إعادة المحاولة تلقائياً';
  }
  if (!online) return 'بانتظار الإنترنت';
  return 'بانتظار الرفع';
}
