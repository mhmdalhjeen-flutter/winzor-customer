import { get, set } from 'idb-keyval';
import {
  submitStoreOrder,
  submitAllOrders,
  buildVerificationEntriesFromConfirm,
  buildVerificationEntriesFromCheckout,
} from '../utils/checkoutActions';

const QUEUE_KEY = 'winzor-pending-orders-v1';
const CHANGE_EVENT = 'winzor-pending-orders-changed';

function notifyChanged() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

export function subscribePendingOrders(listener) {
  if (typeof window === 'undefined') return () => {};
  const handler = () => listener();
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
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
  await set(QUEUE_KEY, list);
  notifyChanged();
}

function createId() {
  return `po_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Enqueue a complete offline order payload for later sync.
 * @param {object} entry
 */
export async function enqueuePendingOrder(entry) {
  const item = {
    id: createId(),
    createdAt: Date.now(),
    status: 'waiting',
    attempts: 0,
    lastError: null,
    ...entry,
  };
  const queue = await readQueue();
  queue.push(item);
  await writeQueue(queue);
  return item;
}

export async function getPendingOrders() {
  return readQueue();
}

export async function getPendingOrdersCount() {
  const queue = await readQueue();
  return queue.length;
}

export async function removePendingOrder(id) {
  const queue = await readQueue();
  const next = queue.filter((item) => item.id !== id);
  await writeQueue(next);
}

export async function updatePendingOrder(id, patch) {
  const queue = await readQueue();
  const next = queue.map((item) => (
    item.id === id ? { ...item, ...patch } : item
  ));
  await writeQueue(next);
}

/**
 * Flush pending orders one-by-one. Failed items stay in the queue.
 * @returns {{ sent: number, failed: number, results: object[] }}
 */
export async function flushPendingOrders() {
  const queue = await readQueue();
  if (!queue.length) {
    return { sent: 0, failed: 0, results: [] };
  }

  const remaining = [];
  const results = [];
  let sent = 0;
  let failed = 0;

  for (const item of queue) {
    try {
      let data;
      let verificationCodes = [];

      if (item.mode === 'all') {
        data = await submitAllOrders();
        verificationCodes = buildVerificationEntriesFromCheckout(
          data,
          item.containers || [],
        );
      } else {
        data = await submitStoreOrder(item.storeId, item.draft);
        verificationCodes = buildVerificationEntriesFromConfirm(
          data,
          item.storeName || null,
        );
      }

      sent += 1;
      results.push({
        id: item.id,
        ok: true,
        data,
        verificationCodes,
        entry: item,
      });
    } catch (err) {
      failed += 1;
      remaining.push({
        ...item,
        attempts: (item.attempts || 0) + 1,
        lastError: err?.response?.data?.message || err?.message || 'sync_failed',
        status: 'waiting',
      });
      results.push({ id: item.id, ok: false, error: err, entry: item });
    }
  }

  await writeQueue(remaining);
  return { sent, failed, results };
}
