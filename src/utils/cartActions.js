import api from '../api/axios';
import { queryClient, queryKeys } from '../lib/queryClient';
import { normalizeCartItemType, cartItemMatches, getStoreIdFromContainer } from './cartHelpers';
import {
  emptyCart,
  applyAddToCart,
  applyUpdateCartQty,
  applyRemoveCartItem,
  applyRemoveStoreContainer,
} from './cartMutations';
import {
  addToGuestCart,
  updateGuestCartQty,
  removeFromGuestCart,
  readGuestCart,
  clearGuestCart,
} from './guestCartService';
import { isBrowserOnline } from '../offline/networkStatus';
import { enqueueCartLineOperation } from '../offline/pendingOrdersQueue';
import { peekCartSnapshot, saveCartSnapshot } from '../offline/offlineCart';

/**
 * Every cart write follows the same shape:
 *
 *   1. apply the change locally and publish it to the query cache (instant UI)
 *   2. talk to the server in the background
 *   3. adopt the server's cart on success, roll back on a real failure,
 *      or queue the change when the failure was only a missing connection
 *
 * Nothing here awaits a cart refetch, so a button never waits on `GET /cart`.
 */

export function isNetworkError(err) {
  return !err?.response
    || err?.code === 'ERR_NETWORK'
    || err?.code === 'ECONNABORTED'
    || err?.message === 'Network Error';
}

function readCartCache() {
  const cached = queryClient.getQueryData(queryKeys.cart);
  if (cached && Array.isArray(cached.containers)) return cached;
  return peekCartSnapshot() || emptyCart();
}

function publishCart(cart, { persist }) {
  queryClient.setQueryData(queryKeys.cart, cart);
  if (persist) saveCartSnapshot(cart);
  return cart;
}

function findRow(cart, itemId, itemType, purchaseMethod) {
  for (const container of cart?.containers || []) {
    for (const row of container.items || []) {
      if (cartItemMatches(row, itemId, itemType, purchaseMethod)) {
        return { row, container };
      }
    }
  }
  return { row: null, container: null };
}

/**
 * Queue the line's resulting state (not the delta) so replay is idempotent.
 */
async function queueCartLine(nextCart, { itemId, itemType, purchaseMethod, item }) {
  const { row, container } = findRow(nextCart, itemId, itemType, purchaseMethod);
  const storeSource = container || {};

  await enqueueCartLineOperation({
    itemId,
    itemType,
    purchaseMethod,
    targetQuantity: row?.quantity ?? 0,
    targetAmount: row?.requestedAmount ?? 0,
    item: row?.item || item || null,
    itemName: row?.item?.name || row?.item?.title || item?.name || item?.title || null,
    storeId: getStoreIdFromContainer(storeSource) || item?.store?._id || null,
    storeName: storeSource.storeName || storeSource.store?.name || item?.store?.name || null,
  });
}

/**
 * Run a cart write with optimistic local state.
 * @returns {Promise<{ queuedOffline: boolean }>}
 */
async function runCartWrite({
  isAuth,
  optimistic,
  guestWrite,
  request,
  lineRef,
}) {
  const previous = readCartCache();
  const next = optimistic(previous);

  if (!isAuth) {
    // Guests have no server cart; localStorage is the source of truth.
    publishCart(guestWrite(), { persist: false });
    return { queuedOffline: false };
  }

  publishCart(next, { persist: true });

  if (!isBrowserOnline()) {
    await queueCartLine(next, lineRef);
    return { queuedOffline: true };
  }

  try {
    const data = await request();
    if (data && Array.isArray(data.containers)) {
      publishCart(data, { persist: true });
    }
    return { queuedOffline: false };
  } catch (err) {
    if (isNetworkError(err)) {
      // Connection died mid-write — keep the local change and sync it later.
      await queueCartLine(next, lineRef);
      return { queuedOffline: true };
    }
    publishCart(previous, { persist: true });
    throw err;
  }
}

export async function addItemToCart({
  item, itemType, quantity = 1, purchaseMethod = 'quantity', requestedAmount, isAuth,
}) {
  const method = purchaseMethod === 'price' ? 'price' : 'quantity';
  const payload = {
    itemId: item._id,
    itemType: normalizeCartItemType(itemType).toLowerCase(),
    purchaseMethod: method,
    quantity: method === 'price' ? 1 : quantity,
  };
  if (method === 'price' && requestedAmount != null) {
    payload.requestedAmount = requestedAmount;
  }

  return runCartWrite({
    isAuth,
    optimistic: (cart) => applyAddToCart(cart, {
      item, itemType, quantity, purchaseMethod: method, requestedAmount,
    }),
    guestWrite: () => addToGuestCart({
      item, itemType, quantity, purchaseMethod: method, requestedAmount,
    }),
    request: async () => (await api.post('/cart/add', payload)).data,
    lineRef: { itemId: item._id, itemType, purchaseMethod: method, item },
  });
}

export async function updateCartItemQty({
  itemId, itemType, quantity, purchaseMethod = 'quantity', requestedAmount, isAuth,
}) {
  const method = purchaseMethod === 'price' ? 'price' : 'quantity';
  const removes = method === 'price'
    ? (quantity <= 0 || !requestedAmount)
    : quantity <= 0;

  return runCartWrite({
    isAuth,
    optimistic: (cart) => applyUpdateCartQty(cart, {
      itemId, itemType, quantity, purchaseMethod: method, requestedAmount,
    }),
    guestWrite: () => updateGuestCartQty({
      itemId, itemType, quantity, purchaseMethod: method, requestedAmount,
    }),
    request: async () => {
      if (removes) {
        const { data } = await api.delete('/cart/remove', {
          data: { itemId, itemType: normalizeCartItemType(itemType), purchaseMethod: method },
        });
        return data;
      }
      const { data } = await api.patch('/cart/update', {
        itemId,
        itemType: normalizeCartItemType(itemType),
        quantity: method === 'price' ? 1 : quantity,
        purchaseMethod: method,
        requestedAmount,
      });
      return data;
    },
    lineRef: { itemId, itemType, purchaseMethod: method, item: null },
  });
}

export async function removeCartItem({ itemId, itemType, purchaseMethod = 'quantity', isAuth }) {
  const method = purchaseMethod === 'price' ? 'price' : 'quantity';

  return runCartWrite({
    isAuth,
    optimistic: (cart) => applyRemoveCartItem(cart, { itemId, itemType, purchaseMethod: method }),
    guestWrite: () => removeFromGuestCart({ itemId, itemType, purchaseMethod: method }),
    request: async () => {
      const { data } = await api.delete('/cart/remove', {
        data: {
          itemId,
          itemType: normalizeCartItemType(itemType),
          purchaseMethod: method,
        },
      });
      return data;
    },
    lineRef: { itemId, itemType, purchaseMethod: method, item: null },
  });
}

/**
 * Empty the baskets an offline order just consumed, so the cart reflects the
 * order the customer placed even before it reaches the server.
 * @param {string[]|null} storeIds null clears every basket (bulk checkout)
 */
export function dropStoresFromLocalCart(storeIds) {
  const current = readCartCache();
  const next = storeIds
    ? storeIds.reduce((cart, storeId) => applyRemoveStoreContainer(cart, storeId), current)
    : emptyCart();
  return publishCart(next, { persist: true });
}

export async function mergeGuestCartToServer() {
  const cart = readGuestCart();
  const containers = cart.containers || [];
  if (!containers.length) return;

  // One read instead of one per item; the loop keeps its own running view.
  let serverRows = [];
  try {
    const { data } = await api.get('/cart');
    serverRows = (data?.containers || []).flatMap((c) => c.items || []);
  } catch {
    /* merge best-effort against an assumed-empty server cart */
  }

  for (const container of containers) {
    for (const row of container.items || []) {
      const itemId = row.item?._id || row.item?.id;
      if (!itemId) continue;
      const itemType = normalizeCartItemType(row.itemType).toLowerCase();
      const purchaseMethod = row.purchaseMethod === 'price' ? 'price' : 'quantity';
      const quantity = row.quantity || 1;

      try {
        const existing = serverRows.find((r) => cartItemMatches(r, itemId, itemType, purchaseMethod));
        if (existing && purchaseMethod === 'quantity') {
          await api.patch('/cart/update', {
            itemId,
            itemType: normalizeCartItemType(itemType),
            quantity: Math.min(99, (existing.quantity || 0) + quantity),
            purchaseMethod,
          });
          existing.quantity = Math.min(99, (existing.quantity || 0) + quantity);
        } else {
          await api.post('/cart/add', {
            itemId,
            itemType,
            quantity: purchaseMethod === 'price' ? 1 : quantity,
            purchaseMethod,
            ...(purchaseMethod === 'price' ? { requestedAmount: row.requestedAmount } : {}),
          });
          serverRows.push({ ...row, quantity });
        }
      } catch {
        /* keep merging remaining items */
      }
    }
  }

  clearGuestCart();
  await queryClient.invalidateQueries({ queryKey: queryKeys.cart });
}
