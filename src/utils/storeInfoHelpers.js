import { getPaymentMethodLabel } from './checkoutConstants';
import { getPaymentMethodStoreNote, getStoreEnabledPaymentMethods } from './storePaymentHelpers';

const RECEIVING_NOTE_LABELS = {
  freeNearbyDelivery: 'توصيل قريب',
  storePickup: 'استلام من المتجر',
};

/**
 * Optional informational notes from the store owner (not binding on payment/pickup choice).
 */
export function collectStoreOwnerNotes(store) {
  if (!store) return [];

  const notes = [];
  const receiving = store.receivingMethods || {};

  Object.entries(RECEIVING_NOTE_LABELS).forEach(([key, label]) => {
    const text = String(receiving[key]?.note || '').trim();
    if (text) notes.push({ label, text });
  });

  getStoreEnabledPaymentMethods(store).forEach((methodId) => {
    const text = getPaymentMethodStoreNote(store, methodId);
    if (text) {
      notes.push({
        label: getPaymentMethodLabel(methodId) || methodId,
        text,
      });
    }
  });

  return notes;
}

/**
 * Currency acceptance summary for store info panel.
 */
export function formatStoreCurrencyPreferences(prefs = {}) {
  if (prefs.acceptsAllCurrencyTypes) {
    return { acceptsAll: true, labels: [] };
  }

  const labels = [];
  if (prefs.acceptsWornCurrency !== false) labels.push('العملة الجديدة');
  if (prefs.acceptsOldCurrency) labels.push('العملة القديمة');

  return { acceptsAll: false, labels };
}

export function hasStoreInfoContent(store) {
  const notes = collectStoreOwnerNotes(store);
  const currency = formatStoreCurrencyPreferences(store?.currencyPreferences || {});
  return notes.length > 0 || currency.acceptsAll || currency.labels.length > 0;
}
