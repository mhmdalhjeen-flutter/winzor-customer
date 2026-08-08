/**
 * Durable cart snapshot for signed-in customers.
 *
 * The server cart is mirrored locally on every successful read/write so the
 * cart stays browsable and editable with no connection. Offline edits are
 * applied to this snapshot immediately and queued for replay, which keeps the
 * UI and the eventual server state consistent.
 */

import { get, set, del } from 'idb-keyval';
import { emptyCart } from '../utils/cartMutations';

const SNAPSHOT_KEY = 'winzor-cart-snapshot-v1';

/** In-memory mirror so synchronous readers never race the IndexedDB round trip. */
let memorySnapshot = null;

function normalize(cart) {
  if (!cart || !Array.isArray(cart.containers)) return emptyCart();
  return cart;
}

export function peekCartSnapshot() {
  return memorySnapshot;
}

export async function readCartSnapshot() {
  if (memorySnapshot) return memorySnapshot;
  try {
    const stored = await get(SNAPSHOT_KEY);
    if (stored && Array.isArray(stored.containers)) {
      memorySnapshot = stored;
      return stored;
    }
  } catch {
    /* fall through to an empty cart */
  }
  return emptyCart();
}

export function saveCartSnapshot(cart) {
  const next = normalize(cart);
  memorySnapshot = next;
  // Persistence is best effort — the in-memory mirror already served the UI.
  Promise.resolve(set(SNAPSHOT_KEY, next)).catch(() => {});
  return next;
}

export async function clearCartSnapshot() {
  memorySnapshot = null;
  try {
    await del(SNAPSHOT_KEY);
  } catch {
    /* ignore */
  }
}
