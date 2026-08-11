export function savedItemKey(itemType, itemId) {
  const type = itemType === 'product' || itemType === 'Product' ? 'product' : 'offer';
  return `${type}:${String(itemId)}`;
}

export function parseSavedItemKey(key) {
  if (!key || typeof key !== 'string') return null;
  const [type, id] = key.split(':');
  if (!id) return { itemType: 'offer', itemId: key };
  return {
    itemType: type === 'product' ? 'product' : 'offer',
    itemId: id,
  };
}

export function resolveSavedItemType(item) {
  if (item?.__itemType === 'product') return 'product';
  if (item?.__itemType === 'offer') return 'offer';
  if (item?.title != null && item?.finalPrice != null) return 'offer';
  return 'product';
}

export function normalizeSavedPayload(data = {}) {
  const items = data?.items?.length
    ? data.items
    : (data?.favorites || []).map((offer) => ({ ...offer, __itemType: 'offer' }));

  const savedKeys = (data?.savedKeys?.length
    ? data.savedKeys
    : (data?.favoriteIds || []).map((id) => savedItemKey('offer', id))
  ).map(String);

  return { items, savedKeys };
}
