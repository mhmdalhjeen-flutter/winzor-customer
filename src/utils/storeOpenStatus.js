function asStore(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (value.store && typeof value.store === 'object' && !Array.isArray(value.store)) {
    return value.store;
  }
  return value;
}

/** Closed only when the store document explicitly says isOpen === false. Missing field = open. */
export function isStoreClosed(item, fallbackStore) {
  const store = asStore(fallbackStore) || asStore(item);
  return store?.isOpen === false;
}

export function storeOpenStatusLabel(store) {
  return isStoreClosed(store) ? 'مغلق حاليًا' : 'نشط';
}
