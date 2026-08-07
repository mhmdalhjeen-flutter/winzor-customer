import { get, set } from 'idb-keyval';
import api from '../api/axios';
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

/** Operation types supported by the shared offline sync queue. */
export const PENDING_OP_TYPE = {
  STORE_ORDER: 'store_order',
  COMPETITION_JOIN: 'competition_join',
  COMPETITION_CHANCE: 'competition_chance',
};

export function getPendingOpType(entry) {
  if (entry?.type) return entry.type;
  if (entry?.competitionId) {
    return entry.isChanceIncrease
      ? PENDING_OP_TYPE.COMPETITION_CHANCE
      : PENDING_OP_TYPE.COMPETITION_JOIN;
  }
  return PENDING_OP_TYPE.STORE_ORDER;
}

export function isStoreOrderOp(entry) {
  return getPendingOpType(entry) === PENDING_OP_TYPE.STORE_ORDER;
}

export function isCompetitionOp(entry) {
  const type = getPendingOpType(entry);
  return type === PENDING_OP_TYPE.COMPETITION_JOIN
    || type === PENDING_OP_TYPE.COMPETITION_CHANCE;
}

/** Errors that must never be auto-retried against confirm / join APIs */
export function isNonRetryableOrderError(errOrCode) {
  const status = typeof errOrCode === 'number'
    ? errOrCode
    : errOrCode?.response?.status;
  // 429: rate limited — retrying makes it worse
  // 4xx (except 408/425): client/business errors won't succeed by spamming
  if (status === 429) return true;
  if (status === 401 || status === 403 || status === 404 || status === 409 || status === 422) {
    return true;
  }
  if (status >= 400 && status < 500 && status !== 408 && status !== 425) {
    return true;
  }
  return false;
}

function notifyChanged(detail = { type: 'change' }) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail }));
}

function notifySync(detail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail }));
}

export function subscribePendingOrders(listener) {
  if (typeof window === 'undefined') return () => {};
  const handler = (event) => listener(event.detail || { type: 'change' });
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

async function writeQueue(list, detail = { type: 'change' }) {
  await set(QUEUE_KEY, Array.isArray(list) ? list : []);
  notifyChanged(detail);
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

export function isAutoRetryablePendingOrder(entry) {
  if (!entry) return false;
  if (entry.noAutoRetry) return false;
  if (entry.lastStatusCode === 429) return false;
  if (entry.status === PENDING_ORDER_STATUS.UPLOADING) return false;
  return true;
}

/**
 * Enqueue any offline operation (store order, competition join, etc.).
 * Legacy callers without `type` default to store_order.
 */
export async function enqueuePendingOrder(entry) {
  const item = {
    id: createId(),
    createdAt: Date.now(),
    status: PENDING_ORDER_STATUS.WAITING,
    attempts: 0,
    lastError: null,
    lastAttemptAt: null,
    lastStatusCode: null,
    noAutoRetry: false,
    type: PENDING_OP_TYPE.STORE_ORDER,
    ...entry,
  };
  item.type = getPendingOpType(item);
  const queue = await readQueue();
  queue.push(item);
  await writeQueue(queue, { type: 'enqueue', id: item.id });
  return item;
}

/**
 * Enqueue competition join / chance-increase for later sync.
 */
export async function enqueuePendingCompetitionAction({
  competitionId,
  competitionTitle,
  entries,
  pointsCost,
  isChanceIncrease = false,
}) {
  return enqueuePendingOrder({
    type: isChanceIncrease
      ? PENDING_OP_TYPE.COMPETITION_CHANCE
      : PENDING_OP_TYPE.COMPETITION_JOIN,
    competitionId: String(competitionId),
    competitionTitle: competitionTitle || null,
    entries: Math.max(1, Number(entries) || 1),
    pointsCost: pointsCost ?? null,
    isChanceIncrease: Boolean(isChanceIncrease),
  });
}

export async function getPendingOrders() {
  return sortByCreatedAt(await readQueue());
}

export async function getPendingOrdersCount() {
  const queue = await readQueue();
  return queue.length;
}

export async function getRetryablePendingOrdersCount() {
  const queue = await readQueue();
  return queue.filter(isAutoRetryablePendingOrder).length;
}

export async function removePendingOrder(id) {
  const queue = await readQueue();
  const next = queue.filter((item) => item.id !== id);
  await writeQueue(next, { type: 'remove', id });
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
  // Status/progress updates must NOT look like a new enqueue (avoids sync storms).
  if (found) await writeQueue(next, { type: 'update', id });
  return found;
}

async function submitStoreOrderItem(item) {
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

async function submitCompetitionItem(item) {
  if (!item.competitionId) {
    throw new Error('missing_competition_id');
  }
  const entries = Math.max(1, Number(item.entries) || 1);
  // Server verifies points, deducts, and registers participation / chance increase.
  const { data } = await api.post(`/competitions/${item.competitionId}/join`, { entries });
  return { data, verificationCodes: [] };
}

async function submitQueuedItem(item) {
  const type = getPendingOpType(item);
  if (
    type === PENDING_OP_TYPE.COMPETITION_JOIN
    || type === PENDING_OP_TYPE.COMPETITION_CHANCE
  ) {
    return submitCompetitionItem(item);
  }
  return submitStoreOrderItem(item);
}

/**
 * Upload a single queued operation. Removes it only on success.
 * Post-success cache refreshes are the caller's responsibility and must not
 * re-queue the item if they fail.
 * @param {string} id
 * @param {{ force?: boolean }} [options] force=true bypasses noAutoRetry (manual retry)
 */
export async function uploadPendingOrder(id, options = {}) {
  const { force = false } = options;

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

  if (!force && item.noAutoRetry) {
    return {
      ok: false,
      skipped: true,
      rateLimited: item.lastStatusCode === 429,
      error: item.lastError || 'no_auto_retry',
      entry: item,
    };
  }

  if (item.status === PENDING_ORDER_STATUS.UPLOADING && !force) {
    return {
      ok: false,
      skipped: true,
      error: 'already_uploading',
      entry: item,
    };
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
    const status = err?.response?.status || null;
    const message = err?.response?.data?.message || err?.message || 'sync_failed';
    const nonRetryable = isNonRetryableOrderError(err);
    const rateLimited = status === 429;

    await updatePendingOrder(id, {
      status: PENDING_ORDER_STATUS.FAILED,
      attempts: (item.attempts || 0) + 1,
      lastError: rateLimited
        ? 'تم تجاوز حد الطلبات. لن تتم إعادة المحاولة تلقائياً.'
        : message,
      lastAttemptAt: Date.now(),
      lastStatusCode: status,
      noAutoRetry: nonRetryable,
    });
    notifySync({
      state: 'failed',
      id,
      error: message,
      status,
      rateLimited,
      noAutoRetry: nonRetryable,
    });
    return {
      ok: false,
      id,
      error: message,
      status,
      rateLimited,
      noAutoRetry: nonRetryable,
      entry: {
        ...item,
        status: PENDING_ORDER_STATUS.FAILED,
        lastError: message,
        lastStatusCode: status,
        noAutoRetry: nonRetryable,
      },
      storeNames: storeNamesFromEntry(item),
    };
  }
}

/**
 * Flush retryable pending operations oldest-first (creation order).
 * @param {{ forceAll?: boolean }} [options]
 */
export async function flushPendingOrders(options = {}) {
  const { forceAll = false } = options;
  const queue = sortByCreatedAt(await readQueue());
  if (!queue.length) {
    return { sent: 0, failed: 0, skipped: 0, results: [], rateLimited: false };
  }

  if (!isBrowserOnline()) {
    return {
      sent: 0,
      failed: queue.length,
      skipped: 0,
      offline: true,
      rateLimited: false,
      results: queue.map((entry) => ({ id: entry.id, ok: false, offline: true, entry })),
    };
  }

  notifySync({ state: 'flush-start', count: queue.length });

  const results = [];
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  let rateLimited = false;

  for (const item of queue) {
    const latest = (await readQueue()).find((entry) => entry.id === item.id);
    if (!latest) continue;

    if (!forceAll && !isAutoRetryablePendingOrder(latest)) {
      skipped += 1;
      results.push({
        id: latest.id,
        ok: false,
        skipped: true,
        rateLimited: latest.lastStatusCode === 429,
        entry: latest,
      });
      continue;
    }

    const result = await uploadPendingOrder(latest.id, { force: forceAll });
    results.push(result);
    if (result.ok) sent += 1;
    else if (result.skipped) skipped += 1;
    else failed += 1;

    if (result.rateLimited) {
      rateLimited = true;
      // Stop the whole flush — further requests would also 429.
      break;
    }

    if (!isBrowserOnline()) break;
  }

  notifySync({ state: 'flush-done', sent, failed, skipped, rateLimited });
  return { sent, failed, skipped, results, rateLimited };
}

export function getPendingOrderStoreLabel(entry) {
  const names = storeNamesFromEntry(entry);
  if (!names.length) return 'متجر';
  if (names.length === 1) return names[0];
  return `${names[0]} +${names.length - 1}`;
}

export function getPendingOpTypeLabel(entry) {
  switch (getPendingOpType(entry)) {
    case PENDING_OP_TYPE.COMPETITION_JOIN:
      return 'مشاركة في مسابقة';
    case PENDING_OP_TYPE.COMPETITION_CHANCE:
      return 'زيادة فرص المسابقة';
    default:
      return 'طلب متجر';
  }
}

export function getPendingOpSubtitle(entry) {
  if (isCompetitionOp(entry)) {
    const title = entry?.competitionTitle || 'مسابقة';
    const n = entry?.entries || 1;
    return `${title} · ${n} مشاركة`;
  }
  return getPendingOrderStoreLabel(entry);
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
  if (status === PENDING_ORDER_STATUS.UPLOADING) return 'جاري الإرسال...';
  if (entry?.lastStatusCode === 429 || entry?.noAutoRetry) {
    return 'فشل الإرسال — أعد المحاولة يدوياً';
  }
  if (status === PENDING_ORDER_STATUS.FAILED) {
    return 'فشل الإرسال، سيتم إعادة المحاولة تلقائياً';
  }
  if (!online) return 'بانتظار الإنترنت';
  return 'بانتظار الإرسال';
}
