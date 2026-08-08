/**
 * Replacement selections live in localStorage so a choice made offline
 * survives closing the app before the connection comes back. Older drafts in
 * sessionStorage are still read once, then migrated.
 */

const STORAGE_PREFIX = 'winzor_order_replace_';

function key(orderId) {
  return `${STORAGE_PREFIX}${orderId}`;
}

export function getReplacementDraft(orderId) {
  if (!orderId) return [];
  try {
    const raw = localStorage.getItem(key(orderId)) ?? sessionStorage.getItem(key(orderId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setReplacementDraft(orderId, items) {
  if (!orderId) return;
  try {
    localStorage.setItem(key(orderId), JSON.stringify(items || []));
    sessionStorage.removeItem(key(orderId));
  } catch {
    /* ignore */
  }
}

export function clearReplacementDraft(orderId) {
  if (!orderId) return;
  try {
    localStorage.removeItem(key(orderId));
    sessionStorage.removeItem(key(orderId));
  } catch {
    /* ignore */
  }
}

export function addReplacementDraftItem(orderId, item) {
  const list = getReplacementDraft(orderId);
  const itemId = String(item.itemId || item._id);
  const purchaseMethod = item.purchaseMethod || 'quantity';
  const idx = list.findIndex(
    (row) => String(row.itemId) === itemId
      && row.itemType === item.itemType
      && (row.purchaseMethod || 'quantity') === purchaseMethod
  );

  if (purchaseMethod === 'price') {
    const amount = Number(item.requestedAmount) || 0;
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        requestedAmount: amount,
        quantity: 1,
        name: item.name || list[idx].name,
        price: item.price ?? list[idx].price,
        image: item.image || list[idx].image,
      };
    } else {
      list.push({
        itemId,
        itemType: item.itemType === 'Offer' || item.itemType === 'offer' ? 'Offer' : 'Product',
        purchaseMethod: 'price',
        quantity: 1,
        requestedAmount: amount,
        name: item.name || '',
        price: item.price ?? amount,
        image: item.image || '',
      });
    }
  } else {
    const qty = Math.max(1, Number(item.quantity) || 1);
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        quantity: qty,
        name: item.name || list[idx].name,
        price: item.price ?? list[idx].price,
        image: item.image || list[idx].image,
      };
    } else {
      list.push({
        itemId,
        itemType: item.itemType === 'Offer' || item.itemType === 'offer' ? 'Offer' : 'Product',
        purchaseMethod: 'quantity',
        quantity: qty,
        name: item.name || '',
        price: item.price ?? 0,
        image: item.image || '',
      });
    }
  }

  setReplacementDraft(orderId, list);
  return list;
}

export function removeReplacementDraftItem(orderId, itemId, itemType, purchaseMethod = 'quantity') {
  const list = getReplacementDraft(orderId).filter(
    (row) => !(
      String(row.itemId) === String(itemId)
      && row.itemType === (itemType === 'offer' ? 'Offer' : itemType === 'product' ? 'Product' : itemType)
      && (row.purchaseMethod || 'quantity') === purchaseMethod
    )
  );
  setReplacementDraft(orderId, list);
  return list;
}

export function getReplacementDraftCount(orderId) {
  return getReplacementDraft(orderId).reduce((sum, row) => sum + (row.quantity || 1), 0);
}
