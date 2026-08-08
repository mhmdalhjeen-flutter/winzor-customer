import { get, set } from 'idb-keyval';
import api from '../api/axios';
import {
  submitStoreOrder,
  submitAllOrders,
  buildVerificationEntriesFromConfirm,
  buildVerificationEntriesFromCheckout,
} from '../utils/checkoutActions';
import { normalizeCartItemType } from '../utils/cartHelpers';
import {
  discardOfflineUpload,
  isOfflineUploadRef,
  materializeUploadRefs,
  pruneOfflineUploads,
} from './offlineUploads';
import { resolveOrderModification } from '../services/orderService';
import { resolveSessionOrderId } from '../utils/deliverySessionStorage';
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
  CART_LINE: 'cart_line',
  STORE_ORDER: 'store_order',
  DELIVERY_TRIP: 'delivery_trip',
  ORDER_MODIFICATION: 'order_modification',
  PROMO_CODE: 'promo_code',
  COMPETITION_JOIN: 'competition_join',
  COMPETITION_CHANCE: 'competition_chance',
};

/**
 * Cart edits, the order built from them, and the delivery trip that carries
 * that order form one dependency chain. If any link fails, everything after it
 * is held back rather than replayed against a cart the server never received.
 */
export const CART_PIPELINE_CHAIN = 'cart-pipeline';

/**
 * Modifications of one order form their own chain, keyed by order id: a second
 * modification must never overtake the first, or it would be computed against
 * items the server has not replaced yet.
 */
export function orderModificationChain(orderId) {
  return `order-modification:${orderId}`;
}

const CHAIN_BY_TYPE = {
  [PENDING_OP_TYPE.CART_LINE]: CART_PIPELINE_CHAIN,
  [PENDING_OP_TYPE.STORE_ORDER]: CART_PIPELINE_CHAIN,
  [PENDING_OP_TYPE.DELIVERY_TRIP]: CART_PIPELINE_CHAIN,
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

export function getPendingOpChain(entry) {
  if (getPendingOpType(entry) === PENDING_OP_TYPE.ORDER_MODIFICATION) {
    return entry?.orderId ? orderModificationChain(entry.orderId) : null;
  }
  return CHAIN_BY_TYPE[getPendingOpType(entry)] || null;
}

export function isStoreOrderOp(entry) {
  return getPendingOpType(entry) === PENDING_OP_TYPE.STORE_ORDER;
}

export function isCartLineOp(entry) {
  return getPendingOpType(entry) === PENDING_OP_TYPE.CART_LINE;
}

export function isDeliveryTripOp(entry) {
  return getPendingOpType(entry) === PENDING_OP_TYPE.DELIVERY_TRIP;
}

export function isOrderModificationOp(entry) {
  return getPendingOpType(entry) === PENDING_OP_TYPE.ORDER_MODIFICATION;
}

export function isPromoCodeOp(entry) {
  return getPendingOpType(entry) === PENDING_OP_TYPE.PROMO_CODE;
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

/** Stable per-operation key so a replayed upload can never create a duplicate. */
export function createClientOperationId() {
  return `cop_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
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
    clientOperationId: createClientOperationId(),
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

export function buildCartLineKey({ itemId, itemType, purchaseMethod }) {
  const method = purchaseMethod === 'price' ? 'price' : 'quantity';
  return `${normalizeCartItemType(itemType)}:${String(itemId)}:${method}`;
}

/**
 * Queue the *desired final state* of one cart line rather than a delta.
 *
 * Absolute targets make replay idempotent and let repeated taps on − / +
 * collapse into a single pending operation, so ten offline taps still produce
 * one request when the connection returns.
 */
export async function enqueueCartLineOperation({
  itemId,
  itemType,
  purchaseMethod = 'quantity',
  targetQuantity = 0,
  targetAmount = 0,
  item = null,
  storeId = null,
  storeName = null,
  itemName = null,
}) {
  const method = purchaseMethod === 'price' ? 'price' : 'quantity';
  const lineKey = buildCartLineKey({ itemId, itemType, purchaseMethod: method });
  const queue = await readQueue();

  // Never fold a new intent into an edit that a queued order was already
  // built from — that order must confirm the cart the customer reviewed.
  const lastOrderAt = queue
    .filter(isStoreOrderOp)
    .reduce((latest, entry) => Math.max(latest, entry.createdAt || 0), 0);

  const existingIdx = queue.findIndex(
    (entry) => isCartLineOp(entry)
      && entry.lineKey === lineKey
      && entry.status !== PENDING_ORDER_STATUS.UPLOADING
      && (entry.createdAt || 0) > lastOrderAt,
  );

  if (existingIdx >= 0) {
    const existing = queue[existingIdx];
    const merged = {
      ...existing,
      targetQuantity: method === 'price' ? 1 : targetQuantity,
      targetAmount: method === 'price' ? targetAmount : 0,
      item: item || existing.item,
      itemName: itemName || existing.itemName,
      storeId: storeId || existing.storeId,
      storeName: storeName || existing.storeName,
      // A fresh intent clears a previous failure so auto-sync picks it up again.
      status: PENDING_ORDER_STATUS.WAITING,
      lastError: null,
      lastStatusCode: null,
      noAutoRetry: false,
      updatedAt: Date.now(),
    };
    queue[existingIdx] = merged;
    await writeQueue(queue, { type: 'enqueue', id: merged.id });
    return merged;
  }

  return enqueuePendingOrder({
    type: PENDING_OP_TYPE.CART_LINE,
    lineKey,
    itemId: String(itemId),
    itemType: normalizeCartItemType(itemType),
    purchaseMethod: method,
    targetQuantity: method === 'price' ? 1 : targetQuantity,
    targetAmount: method === 'price' ? targetAmount : 0,
    item,
    itemName: itemName || item?.name || item?.title || null,
    storeId: storeId ? String(storeId) : null,
    storeName,
  });
}

/**
 * Queue a delivery trip confirmation. `dependsOnOpIds` lists queued store
 * orders whose server ids are not known yet; they are filled in as those
 * orders sync.
 */
export async function enqueuePendingDeliveryTrip({
  sessionId,
  companyId,
  companyName,
  orderIds = [],
  dependsOnOpIds = [],
  deliveryFee = 0,
  deliveryAddress = '',
  contactNumber = '',
  paymentMethod = '',
  paymentNotes = '',
  paymentProof = '',
  transferInformation = {},
  orderCount = 0,
}) {
  return enqueuePendingOrder({
    type: PENDING_OP_TYPE.DELIVERY_TRIP,
    sessionId: sessionId || null,
    companyId: companyId || null,
    companyName: companyName || null,
    orderIds: orderIds.filter(Boolean).map(String),
    dependsOnOpIds: dependsOnOpIds.filter(Boolean).map(String),
    deliveryFee,
    deliveryAddress,
    contactNumber,
    paymentMethod,
    paymentNotes,
    paymentProof,
    transferInformation,
    orderCount,
  });
}

/**
 * Queue a modification the customer resolved offline (delivery change, removing
 * unavailable items, or a replacement with its optional difference payment).
 *
 * `payload` is sent to the server verbatim so the exact choices reach the store;
 * the extra fields are only there to describe the operation in the pending list.
 */
export async function enqueuePendingOrderModification({
  orderId,
  orderNumber = null,
  storeName = null,
  action,
  payload,
  summary = null,
}) {
  if (!orderId) throw new Error('missing_order_id');

  return enqueuePendingOrder({
    type: PENDING_OP_TYPE.ORDER_MODIFICATION,
    orderId: String(orderId),
    orderNumber,
    storeName,
    action,
    payload: payload || {},
    summary,
  });
}

/**
 * Queue a points/card code for verification once the connection returns.
 *
 * Nothing is credited here: the code is only held. The server runs the normal
 * validation on upload and it is that response — valid or not — the customer
 * finally sees.
 *
 * @returns {Promise<{ item: object, duplicate: boolean }>} `duplicate` when the
 *   same code is already waiting, so it is never submitted twice.
 */
export async function enqueuePendingPromoCode({ code, storeName = null }) {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) throw new Error('missing_code');

  const queue = await readQueue();
  const existing = queue.find(
    (entry) => isPromoCodeOp(entry) && entry.code === normalized,
  );
  if (existing) return { item: existing, duplicate: true };

  const item = await enqueuePendingOrder({
    type: PENDING_OP_TYPE.PROMO_CODE,
    code: normalized,
    storeName,
  });
  return { item, duplicate: false };
}

export async function getPendingOrders() {
  return sortByCreatedAt(await readQueue());
}

/** Delete stored receipts whose operation was cancelled or already sent. */
export async function pruneUnusedOfflineUploads() {
  const refs = [];
  const collect = (value) => {
    if (isOfflineUploadRef(value)) refs.push(value);
    else if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === 'object') Object.values(value).forEach(collect);
  };

  collect(await readQueue());
  await pruneOfflineUploads(refs);
}

/** Codes still waiting for the server to validate them. */
export async function getPendingPromoCodes() {
  return sortByCreatedAt(await readQueue()).filter(isPromoCodeOp);
}

/** Modifications still waiting to reach the store, for one order or all. */
export async function getPendingOrderModifications(orderId = null) {
  const queued = sortByCreatedAt(await readQueue()).filter(isOrderModificationOp);
  if (!orderId) return queued;
  return queued.filter((entry) => String(entry.orderId) === String(orderId));
}

export async function getPendingOrdersCount() {
  const queue = await readQueue();
  return queue.length;
}

export async function getRetryablePendingOrdersCount() {
  const queue = await readQueue();
  return queue.filter(isAutoRetryablePendingOrder).length;
}

/**
 * Cart edits that still belong to the customer's visible cart, oldest first.
 *
 * Edits already folded into an offline order are excluded: they must still
 * reach the server (the order is built from them) but they are no longer part
 * of the cart the customer is looking at.
 */
export async function getPendingCartLineOps() {
  return sortByCreatedAt(await readQueue())
    .filter((entry) => isCartLineOp(entry) && !entry.consumedByOpId);
}

/**
 * Mark the cart edits an offline order was built from, so the cart empties
 * for that store the moment the order is placed.
 * @param {{ orderOpId: string, storeIds?: string[]|null }} args
 *   `storeIds` null means every store (bulk checkout).
 */
export async function markCartLinesConsumed({ orderOpId, storeIds = null }) {
  const queue = await readQueue();
  const wanted = storeIds ? new Set(storeIds.map(String)) : null;
  let changed = false;

  const next = queue.map((entry) => {
    if (!isCartLineOp(entry) || entry.consumedByOpId) return entry;
    if (wanted && !wanted.has(String(entry.storeId))) return entry;
    changed = true;
    return { ...entry, consumedByOpId: orderOpId };
  });

  if (changed) await writeQueue(next, { type: 'update', id: orderOpId });
}

/** Release cart edits back to the cart when their offline order is cancelled. */
export async function releaseConsumedCartLines(orderOpId) {
  const queue = await readQueue();
  let changed = false;

  const next = queue.map((entry) => {
    if (entry.consumedByOpId !== orderOpId) return entry;
    changed = true;
    const { consumedByOpId, ...rest } = entry;
    return rest;
  });

  if (changed) await writeQueue(next, { type: 'update', id: orderOpId });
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

/**
 * Cancelling is only offered where dropping the operation cannot corrupt a
 * later one. A cart edit that a queued order was built from stays locked.
 */
export function canCancelPendingOp(entry, queue = []) {
  if (!entry) return false;
  if (entry.status === PENDING_ORDER_STATUS.UPLOADING) return false;

  if (isCartLineOp(entry)) {
    return !queue.some(
      (other) => isStoreOrderOp(other) && (other.createdAt || 0) >= (entry.createdAt || 0),
    );
  }

  if (isStoreOrderOp(entry)) {
    // A delivery trip waiting on this order would lose its stop.
    return !queue.some(
      (other) => isDeliveryTripOp(other)
        && (other.dependsOnOpIds || []).includes(entry.id),
    );
  }

  if (isOrderModificationOp(entry)) {
    // A later modification of the same order was computed against this one.
    return !queue.some(
      (other) => isOrderModificationOp(other)
        && other.id !== entry.id
        && String(other.orderId) === String(entry.orderId)
        && (other.createdAt || 0) > (entry.createdAt || 0),
    );
  }

  return true;
}

export function getPendingOpCancelBlockReason(entry, queue = []) {
  if (canCancelPendingOp(entry, queue)) return null;
  if (entry?.status === PENDING_ORDER_STATUS.UPLOADING) return 'جاري الإرسال حالياً';
  if (isCartLineOp(entry)) return 'مرتبط بطلب بانتظار الإرسال';
  if (isStoreOrderOp(entry)) return 'مرتبط بطلب توصيل بانتظار الإرسال';
  if (isOrderModificationOp(entry)) return 'مرتبط بتعديل لاحق على نفس الطلب';
  return 'لا يمكن الإلغاء';
}

async function submitStoreOrderItem(item) {
  let data;
  let verificationCodes = [];

  if (item.mode === 'all') {
    data = await submitAllOrders({ clientOperationId: item.clientOperationId });
    verificationCodes = buildVerificationEntriesFromCheckout(
      data,
      item.containers || [],
    );
  } else {
    if (!item.storeId) {
      throw new Error('missing_store_id');
    }
    data = await submitStoreOrder(item.storeId, item.draft || {}, {
      clientOperationId: item.clientOperationId,
    });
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

/**
 * Replay one cart line by driving the server to the queued absolute target.
 * Update-then-add covers both "line already there" and "line never arrived",
 * and re-running it is a no-op once the target is reached.
 */
async function submitCartLineItem(item) {
  const payloadBase = {
    itemId: item.itemId,
    itemType: normalizeCartItemType(item.itemType),
    purchaseMethod: item.purchaseMethod,
  };

  const wantsRemoval = item.purchaseMethod === 'price'
    ? !(item.targetAmount > 0)
    : !(item.targetQuantity > 0);

  if (wantsRemoval) {
    try {
      const { data } = await api.delete('/cart/remove', { data: payloadBase });
      return { data, verificationCodes: [] };
    } catch (err) {
      // Already absent server-side — the desired state is satisfied.
      if (err?.response?.status === 404) {
        return { data: null, verificationCodes: [] };
      }
      throw err;
    }
  }

  const updatePayload = {
    ...payloadBase,
    quantity: item.purchaseMethod === 'price' ? 1 : item.targetQuantity,
    ...(item.purchaseMethod === 'price' ? { requestedAmount: item.targetAmount } : {}),
  };

  try {
    const { data } = await api.patch('/cart/update', updatePayload);
    return { data, verificationCodes: [] };
  } catch (err) {
    if (err?.response?.status !== 404) throw err;
  }

  const { data } = await api.post('/cart/add', {
    ...payloadBase,
    itemType: normalizeCartItemType(item.itemType).toLowerCase(),
    quantity: item.purchaseMethod === 'price' ? 1 : item.targetQuantity,
    ...(item.purchaseMethod === 'price' ? { requestedAmount: item.targetAmount } : {}),
  });
  return { data, verificationCodes: [] };
}

/**
 * Replay a delivery trip. The server treats `sessionId` as an idempotency key,
 * so a retried confirmation returns the existing trip instead of a second one.
 */
async function submitDeliveryTripItem(item) {
  if (!item.companyId) {
    throw new Error('missing_company_id');
  }
  const { data } = await api.post('/delivery/trips', {
    sessionId: item.sessionId,
    companyId: item.companyId,
    orderIds: (item.orderIds || []).filter(Boolean),
    deliveryFee: item.deliveryFee ?? 0,
    deliveryAddress: item.deliveryAddress || '',
    contactNumber: item.contactNumber || '',
    paymentMethod: item.paymentMethod || '',
    paymentNotes: item.paymentNotes || '',
    paymentProof: item.paymentProof || '',
    transferInformation: item.transferInformation || {},
  });
  return { data, verificationCodes: [] };
}

/**
 * Replay an order modification. `clientOperationId` makes it replay-safe: the
 * server returns the already-modified order instead of applying it twice or
 * rejecting it because the order left `modification_requested`.
 */
async function submitOrderModificationItem(item) {
  if (!item.orderId) {
    throw new Error('missing_order_id');
  }
  const data = await resolveOrderModification(item.orderId, {
    ...(item.payload || {}),
    action: item.action,
    clientOperationId: item.clientOperationId,
  });
  return { data, verificationCodes: [] };
}

/**
 * Verify a saved code. The server runs the same validation as the online path,
 * so an invalid code fails here exactly as it would have failed live.
 */
async function submitPromoCodeItem(item) {
  if (!item.code) {
    throw new Error('missing_code');
  }
  const { data } = await api.post('/promo/redeem', { code: item.code });
  return { data, verificationCodes: [] };
}

async function submitQueuedItem(rawItem) {
  // Receipts picked offline are only references until now. Uploading them
  // first means the operation always reaches the server with its proof, and a
  // failed image upload leaves the whole operation queued for another try.
  const { payload: item, uploadedRefs } = await materializeUploadRefs(rawItem);
  const result = await submitQueuedItemPayload(item);
  await Promise.all(uploadedRefs.map(discardOfflineUpload));
  return result;
}

async function submitQueuedItemPayload(item) {
  switch (getPendingOpType(item)) {
    case PENDING_OP_TYPE.COMPETITION_JOIN:
    case PENDING_OP_TYPE.COMPETITION_CHANCE:
      return submitCompetitionItem(item);
    case PENDING_OP_TYPE.CART_LINE:
      return submitCartLineItem(item);
    case PENDING_OP_TYPE.DELIVERY_TRIP:
      return submitDeliveryTripItem(item);
    case PENDING_OP_TYPE.ORDER_MODIFICATION:
      return submitOrderModificationItem(item);
    case PENDING_OP_TYPE.PROMO_CODE:
      return submitPromoCodeItem(item);
    default:
      return submitStoreOrderItem(item);
  }
}

/**
 * Hand a freshly created order id to whatever is still waiting on it: a queued
 * delivery trip, and the open delivery session if the customer has not reached
 * the confirmation step yet.
 */
async function resolveDependentOperations(uploadedItem, data) {
  if (!isStoreOrderOp(uploadedItem)) return;

  const orderIds = uploadedItem.mode === 'all'
    ? (data?.orders || []).map((o) => o?.id).filter(Boolean)
    : [data?.order?.id || data?.order?._id].filter(Boolean);

  if (!orderIds.length) return;

  resolveSessionOrderId(uploadedItem.id, orderIds[0]);

  const queue = await readQueue();
  let changed = false;

  const next = queue.map((entry) => {
    if (!isDeliveryTripOp(entry)) return entry;
    if (!(entry.dependsOnOpIds || []).includes(uploadedItem.id)) return entry;

    changed = true;
    const merged = new Set([...(entry.orderIds || []), ...orderIds.map(String)]);
    return {
      ...entry,
      orderIds: [...merged],
      dependsOnOpIds: (entry.dependsOnOpIds || []).filter((id) => id !== uploadedItem.id),
    };
  });

  if (changed) await writeQueue(next, { type: 'update', id: uploadedItem.id });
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

  // A manual send must not jump ahead of the cart edits the order was built on.
  const chain = getPendingOpChain(item);
  if (chain) {
    const blocker = queue.find(
      (other) => other.id !== item.id
        && getPendingOpChain(other) === chain
        && (other.createdAt || 0) < (item.createdAt || 0),
    );
    if (blocker) {
      return {
        ok: false,
        skipped: true,
        blockedByDependency: true,
        error: 'awaiting_previous_operation',
        entry: item,
      };
    }
  }

  await updatePendingOrder(id, {
    status: PENDING_ORDER_STATUS.UPLOADING,
    lastAttemptAt: Date.now(),
    lastError: null,
  });
  notifySync({ state: 'uploading', id });

  try {
    const { data, verificationCodes } = await submitQueuedItem(item);
    await resolveDependentOperations(item, data);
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
 * Once an operation in a dependency chain fails, the rest of that chain is
 * held back so an order never reaches the server ahead of its cart edits.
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
  const blockedChains = new Set();
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  let rateLimited = false;

  for (const item of queue) {
    const latest = (await readQueue()).find((entry) => entry.id === item.id);
    if (!latest) continue;

    const chain = getPendingOpChain(latest);

    if (chain && blockedChains.has(chain)) {
      skipped += 1;
      results.push({
        id: latest.id,
        ok: false,
        skipped: true,
        blockedByDependency: true,
        entry: latest,
      });
      continue;
    }

    if (!forceAll && !isAutoRetryablePendingOrder(latest)) {
      skipped += 1;
      if (chain) blockedChains.add(chain);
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

    if (!result.ok && chain) blockedChains.add(chain);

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
    case PENDING_OP_TYPE.CART_LINE:
      return 'تعديل على السلة';
    case PENDING_OP_TYPE.DELIVERY_TRIP:
      return 'تأكيد التوصيل';
    case PENDING_OP_TYPE.ORDER_MODIFICATION:
      return 'تعديل طلب';
    case PENDING_OP_TYPE.PROMO_CODE:
      return 'كود نقاط';
    default:
      return 'طلب متجر';
  }
}

const MODIFICATION_ACTION_LABELS = {
  change_delivery: 'تغيير طريقة التوصيل',
  remove_unavailable: 'إزالة المنتجات غير المتوفرة',
  replace: 'استبدال المنتجات غير المتوفرة',
};

export function getModificationActionLabel(action) {
  return MODIFICATION_ACTION_LABELS[action] || 'تعديل الطلب';
}

export function getPendingOpSubtitle(entry) {
  if (isCompetitionOp(entry)) {
    const title = entry?.competitionTitle || 'مسابقة';
    const n = entry?.entries || 1;
    return `${title} · ${n} مشاركة`;
  }

  if (isCartLineOp(entry)) {
    const name = entry?.itemName || 'عنصر';
    if (entry.purchaseMethod === 'price') {
      return entry.targetAmount > 0
        ? `${name} · ${entry.targetAmount} ₪ (بالقيمة)`
        : `${name} · حذف من السلة`;
    }
    return entry.targetQuantity > 0
      ? `${name} · الكمية ${entry.targetQuantity}`
      : `${name} · حذف من السلة`;
  }

  if (isDeliveryTripOp(entry)) {
    const company = entry?.companyName || 'شركة التوصيل';
    const count = entry?.orderCount || (entry?.orderIds || []).length;
    return count ? `${company} · ${count} طلب` : company;
  }

  if (isOrderModificationOp(entry)) {
    const order = entry?.orderNumber ? `طلب ${entry.orderNumber}` : 'الطلب';
    return `${order} · ${getModificationActionLabel(entry.action)}`;
  }

  if (isPromoCodeOp(entry)) {
    return entry?.storeName ? `${entry.code} · ${entry.storeName}` : entry.code;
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

export function getPendingOrderStatusLabel(entry, { online = true, blocked = false } = {}) {
  const status = entry?.status || PENDING_ORDER_STATUS.WAITING;
  const promo = isPromoCodeOp(entry);

  if (status === PENDING_ORDER_STATUS.UPLOADING) {
    return promo ? 'جاري التحقق من الكود...' : 'جاري الإرسال...';
  }
  if (entry?.lastStatusCode === 429 || entry?.noAutoRetry) {
    return promo
      ? 'تعذّر التحقق من الكود — أعد المحاولة يدوياً'
      : 'فشل الإرسال — أعد المحاولة يدوياً';
  }
  if (status === PENDING_ORDER_STATUS.FAILED) {
    return promo
      ? 'تعذّر التحقق من الكود، ستتم إعادة المحاولة تلقائياً'
      : 'فشل الإرسال، سيتم إعادة المحاولة تلقائياً';
  }
  if (blocked) return 'بانتظار إرسال عملية سابقة';
  if (!online) {
    return promo ? 'بانتظار الإنترنت للتحقق من الكود' : 'بانتظار الإنترنت';
  }
  return promo ? 'بانتظار التحقق' : 'بانتظار الإرسال';
}

/**
 * The failure text to show the customer.
 *
 * Server messages are already written for customers, but transport and guard
 * failures ("Network Error", "missing_order_id") are not — those are replaced
 * with a plain Arabic sentence rather than leaked into the UI.
 */
export function getPendingOpErrorMessage(entry) {
  const raw = entry?.lastError;
  if (!raw || entry.status !== PENDING_ORDER_STATUS.FAILED) return null;

  const looksTechnical = /^[a-z0-9_.\s-]+$/i.test(raw) || raw.length > 160;
  if (looksTechnical) {
    return isPromoCodeOp(entry)
      ? 'تعذّر التحقق من الكود حالياً. سنحاول مجدداً عند توفر الإنترنت.'
      : 'تعذّر إرسال العملية حالياً. سنحاول مجدداً عند توفر الإنترنت.';
  }
  return raw;
}
