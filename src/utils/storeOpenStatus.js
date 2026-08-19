function asStore(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (value.store && typeof value.store === 'object' && !Array.isArray(value.store)) {
    return value.store;
  }
  return value;
}

/** Closed only when the store document explicitly says isOpen === false. Missing field = open. */
export function isStoreClosed(item, fallbackStore) {
  const candidates = [fallbackStore, item];
  for (const candidate of candidates) {
    const store = asStore(candidate);
    if (store?.isOpen === false) return true;
  }
  return false;
}

export function storeOpenStatusLabel(store) {
  return isStoreClosed(store) ? 'مغلق حاليًا' : 'نشط';
}

/** Source of truth — same copy as the Reels closed-store confirm dialog. */
export const CLOSED_STORE_CONFIRM = {
  title: 'هذا المتجر مغلق حاليًا',
  body: 'هل تريد إرسال الطلب ليتم التعامل معه عند فتح المتجر؟',
  confirmLabel: 'إرسال الطلب',
  cancelLabel: 'إلغاء',
};

