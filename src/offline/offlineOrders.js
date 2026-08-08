/**
 * Local copies of orders the customer may still have to act on.
 *
 * A store can ask for a modification at any time, including while the customer
 * is offline. Mirroring those orders on the device is what lets the modify and
 * replacement screens open, price the replacements, and queue the answer
 * without a connection.
 */

import { get, set, del, keys } from 'idb-keyval';

const KEY_PREFIX = 'winzor-order-snapshot-';
/** Snapshots outlive a session but not a stale order; a week is plenty. */
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const memory = new Map();

function storageKey(orderId) {
  return `${KEY_PREFIX}${orderId}`;
}

function orderId(order) {
  return order?.id || order?._id || null;
}

/** The snapshot already in memory, for a first render with no await. */
export function peekOrderSnapshot(id) {
  return id ? memory.get(String(id)) || null : null;
}

export async function readOrderSnapshot(id) {
  if (!id) return null;

  const key = String(id);
  if (memory.has(key)) return memory.get(key);

  try {
    const stored = await get(storageKey(key));
    if (stored?.order) {
      memory.set(key, stored.order);
      return stored.order;
    }
  } catch {
    /* no snapshot available */
  }
  return null;
}

/** Mirror an order locally. Persistence is best effort. */
export function saveOrderSnapshot(order) {
  const id = orderId(order);
  if (!id) return order;

  const key = String(id);
  memory.set(key, order);
  Promise.resolve(set(storageKey(key), { order, savedAt: Date.now() })).catch(() => {});
  return order;
}

export function saveOrderSnapshots(orders = []) {
  orders.forEach(saveOrderSnapshot);
}

export async function clearOrderSnapshot(id) {
  if (!id) return;
  memory.delete(String(id));
  await del(storageKey(String(id))).catch(() => {});
}

/** Drop snapshots old enough that the customer is no longer acting on them. */
export async function pruneOrderSnapshots(now = Date.now()) {
  const stored = await keys().catch(() => []);

  await Promise.all(
    stored
      .filter((key) => typeof key === 'string' && key.startsWith(KEY_PREFIX))
      .map(async (key) => {
        const record = await get(key).catch(() => null);
        if (!record || now - (record.savedAt || 0) < MAX_AGE_MS) return;
        memory.delete(key.slice(KEY_PREFIX.length));
        await del(key).catch(() => {});
      }),
  );
}
