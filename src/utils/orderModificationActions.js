/**
 * The single path every order-modification submission takes.
 *
 * Online it posts as before. With no connection — or when the connection dies
 * mid-request — the same payload is handed to the shared offline queue under
 * the operation id the request already carried, so a replay is recognised by
 * the server instead of modifying the order twice.
 */

import { queryKeys } from '../lib/queryClient';
import { resolveOrderModification } from '../services/orderService';
import { isBrowserOnline } from '../offline/networkStatus';
import { materializeUploadRefs } from '../offline/offlineUploads';
import {
  createClientOperationId,
  enqueuePendingOrderModification,
  getPendingOrderModifications,
} from '../offline/pendingOrdersQueue';
import { peekOrderSnapshot, saveOrderSnapshot } from '../offline/offlineOrders';
import { isNetworkError } from './cartActions';

export const OFFLINE_MODIFICATION_MESSAGE = 'تم حفظ التعديل على جهازك، وسيُرسل تلقائياً عند عودة الإنترنت.';

export const ALREADY_QUEUED_MESSAGE = 'يوجد تعديل محفوظ لهذا الطلب بانتظار الإرسال. راجعه من "طلبات بانتظار الإنترنت".';

/**
 * @param {{
 *   order: object, action: string, payload?: object, summary?: object|null,
 * }} args
 * @returns {Promise<{ queuedOffline: boolean, data: object|null, message: string }>}
 * @throws the original API error when the server rejected the change
 */
export async function submitOrderModification({
  order,
  action,
  payload = {},
  summary = null,
}) {
  const orderId = order?.id || order?._id;
  if (!orderId) throw new Error('missing_order_id');

  // One answer per request. A second one queued behind the first would be
  // computed against items the store has not replaced yet.
  const alreadyQueued = await getPendingOrderModifications(orderId);
  if (alreadyQueued.length) {
    const err = new Error(ALREADY_QUEUED_MESSAGE);
    err.alreadyQueued = true;
    throw err;
  }

  const clientOperationId = createClientOperationId();

  const queueOffline = async () => {
    await enqueuePendingOrderModification({
      orderId,
      orderNumber: order.orderNumber || null,
      storeName: order.storeName || order.store?.name || null,
      action,
      payload: { ...payload, clientOperationId },
      summary,
    });
    return {
      queuedOffline: true,
      data: null,
      message: OFFLINE_MODIFICATION_MESSAGE,
    };
  };

  if (!isBrowserOnline()) return queueOffline();

  try {
    const { payload: resolvedPayload } = await materializeUploadRefs(payload);
    const data = await resolveOrderModification(orderId, {
      ...resolvedPayload,
      action,
      clientOperationId,
    });
    return {
      queuedOffline: false,
      data,
      message: data?.message || 'تم تحديث الطلب',
    };
  } catch (err) {
    if (isNetworkError(err)) return queueOffline();
    throw err;
  }
}

/**
 * Show the order as awaiting store review straight away.
 * A modification that never syncs is corrected by the next server fetch, and
 * stays visible in the pending list until then.
 */
export function markOrderModificationPendingLocally(queryClient, orderId, patch = {}) {
  const resolve = (current) => ({
    ...current,
    ...patch,
    status: 'pending',
    modificationRequest: {
      ...(current.modificationRequest || {}),
      resolvedAt: new Date().toISOString(),
    },
  });

  queryClient.setQueryData(
    queryKeys.orderDetail(orderId),
    (current) => (current ? resolve(current) : current),
  );

  // The device mirror has to agree, or reopening the order offline would
  // invite the customer to answer the same request twice.
  const snapshot = peekOrderSnapshot(orderId);
  if (snapshot) saveOrderSnapshot(resolve(snapshot));
}
