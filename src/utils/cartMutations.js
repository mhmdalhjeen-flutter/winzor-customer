/**
 * Pure cart transforms shared by every local cart representation:
 * the guest cart, the offline overlay for signed-in users, and the
 * optimistic patch applied to the React Query cache before the API answers.
 *
 * Every function takes a cart shaped like the server response
 * (`{ containers: [{ store, storeName, items, total }], total }`) and returns
 * a new cart. Nothing here touches storage or the network.
 */

import { normalizeCartItemType, cartItemMatches, getStoreIdFromContainer } from './cartHelpers';

export const MAX_LINE_QUANTITY = 99;

export function emptyCart() {
  return { containers: [], items: [], total: 0 };
}

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function computeContainerTotal(container) {
  return round2(
    (container?.items || []).reduce(
      (sum, row) => sum + (row.lineTotal ?? (row.unitPrice ?? 0) * (row.quantity ?? 0)),
      0,
    ),
  );
}

export function computeCartTotal(containers) {
  return round2(
    (containers || []).reduce((sum, container) => sum + computeContainerTotal(container), 0),
  );
}

function resolveUnitPrice(item) {
  return item?.price ?? item?.finalPrice ?? item?.priceAfterDiscount ?? 0;
}

/** Build a cart line in the same shape the backend returns. */
export function buildCartRow(item, itemType, quantity, purchaseMethod = 'quantity', requestedAmount) {
  const method = purchaseMethod === 'price' ? 'price' : 'quantity';
  const unitPrice = resolveUnitPrice(item);
  const amount = round2(requestedAmount ?? 0);
  const lineTotal = method === 'price' ? amount : round2(unitPrice * quantity);

  return {
    item,
    itemType: normalizeCartItemType(itemType),
    quantity: method === 'price' ? 1 : quantity,
    purchaseMethod: method,
    ...(method === 'price' ? { requestedAmount: amount } : {}),
    unitPrice: method === 'price' ? amount : unitPrice,
    lineTotal,
  };
}

function resolveStoreFromItem(item) {
  const store = item?.store || {};
  const storeId = store._id || store.id || item?.storeId || '';
  return {
    storeId: String(storeId),
    storeName: store.name || item?.storeName || 'متجر',
    store,
  };
}

/** Rebuild derived fields (`container.total`, flat `items`, grand `total`). */
function finalizeCart(cart, containers) {
  const withTotals = containers.map((container) => ({
    ...container,
    total: computeContainerTotal(container),
  }));

  return {
    ...cart,
    containers: withTotals,
    items: withTotals.flatMap((container) => container.items || []),
    total: computeCartTotal(withTotals),
  };
}

export function applyAddToCart(cart, { item, itemType, quantity = 1, purchaseMethod = 'quantity', requestedAmount }) {
  const base = cart && Array.isArray(cart.containers) ? cart : emptyCart();
  if (!item?._id) return base;

  const { storeId, storeName, store } = resolveStoreFromItem(item);
  const method = purchaseMethod === 'price' ? 'price' : 'quantity';
  const containers = [...(base.containers || [])];

  let index = containers.findIndex(
    (container) => String(getStoreIdFromContainer(container)) === storeId,
  );

  if (index === -1) {
    containers.push({
      store: storeId ? { _id: storeId, name: storeName, logo: store.logo } : store,
      storeName,
      items: [],
      customerNotes: '',
    });
    index = containers.length - 1;
  }

  const container = containers[index];
  const items = [...(container.items || [])];
  const existingIdx = items.findIndex((row) => cartItemMatches(row, item._id, itemType, method));

  if (existingIdx >= 0) {
    const existing = items[existingIdx];
    if (method === 'price') {
      const nextAmount = round2((existing.requestedAmount || 0) + (requestedAmount || 0));
      items[existingIdx] = buildCartRow(existing.item || item, itemType, 1, 'price', nextAmount);
    } else {
      const nextQty = Math.min(MAX_LINE_QUANTITY, (existing.quantity || 0) + quantity);
      items[existingIdx] = buildCartRow(existing.item || item, itemType, nextQty, 'quantity');
    }
  } else if (method === 'price') {
    items.push(buildCartRow(item, itemType, 1, 'price', requestedAmount));
  } else {
    items.push(buildCartRow(item, itemType, quantity, 'quantity'));
  }

  containers[index] = { ...container, items };
  return finalizeCart(base, containers);
}

export function applyUpdateCartQty(cart, { itemId, itemType, quantity, purchaseMethod = 'quantity', requestedAmount }) {
  const base = cart && Array.isArray(cart.containers) ? cart : emptyCart();
  const method = purchaseMethod === 'price' ? 'price' : 'quantity';

  const containers = (base.containers || [])
    .map((container) => {
      const items = (container.items || [])
        .map((row) => {
          if (!cartItemMatches(row, itemId, itemType, method)) return row;
          if (method === 'price') {
            if (!requestedAmount || requestedAmount <= 0) return null;
            return buildCartRow(row.item, itemType, 1, 'price', requestedAmount);
          }
          if (quantity <= 0) return null;
          return buildCartRow(row.item, itemType, Math.min(MAX_LINE_QUANTITY, quantity), 'quantity');
        })
        .filter(Boolean);
      return items.length ? { ...container, items } : null;
    })
    .filter(Boolean);

  return finalizeCart(base, containers);
}

export function applyRemoveCartItem(cart, { itemId, itemType, purchaseMethod = 'quantity' }) {
  return applyUpdateCartQty(cart, { itemId, itemType, quantity: 0, purchaseMethod });
}

/** Drop a whole store basket (used when a store order is confirmed offline). */
export function applyRemoveStoreContainer(cart, storeId) {
  const base = cart && Array.isArray(cart.containers) ? cart : emptyCart();
  const containers = (base.containers || []).filter(
    (container) => String(getStoreIdFromContainer(container)) !== String(storeId),
  );
  return finalizeCart(base, containers);
}

/**
 * Force a line to the absolute state a queued offline edit is aiming for.
 * Used to re-project pending edits on top of a freshly fetched server cart so
 * a refetch never appears to discard the customer's offline work.
 */
export function applyCartLineTarget(cart, operation) {
  if (!operation?.itemId) return cart;

  const { itemId, itemType, purchaseMethod, targetQuantity, targetAmount, item } = operation;
  const method = purchaseMethod === 'price' ? 'price' : 'quantity';
  const wantsRemoval = method === 'price' ? !(targetAmount > 0) : !(targetQuantity > 0);

  if (wantsRemoval) {
    return applyRemoveCartItem(cart, { itemId, itemType, purchaseMethod: method });
  }

  const exists = (cart?.containers || []).some((container) => (container.items || []).some(
    (row) => cartItemMatches(row, itemId, itemType, method),
  ));

  if (exists) {
    return applyUpdateCartQty(cart, {
      itemId,
      itemType,
      quantity: targetQuantity,
      purchaseMethod: method,
      requestedAmount: targetAmount,
    });
  }

  if (!item) return cart;

  return applyAddToCart(cart, {
    item,
    itemType,
    quantity: targetQuantity,
    purchaseMethod: method,
    requestedAmount: targetAmount,
  });
}

/** Re-project every queued cart edit onto a server cart, oldest first. */
export function applyPendingCartLines(cart, operations = []) {
  return operations.reduce((acc, operation) => applyCartLineTarget(acc, operation), cart);
}
