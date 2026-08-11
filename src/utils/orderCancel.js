import { isDigitalPaymentMethod } from './storePaymentHelpers';

const CANCELLABLE_STATUSES = new Set(['pending', 'modification_requested', 'needs_modification']);

/** Customer may cancel only before store confirmation and without electronic payment. */
export function canCustomerCancelOrder(order) {
  if (!order) return false;
  const status = String(order.legacyStatus || order.status || '').toLowerCase();
  if (!CANCELLABLE_STATUSES.has(status)) return false;
  if (isDigitalPaymentMethod(order.paymentMethod)) return false;
  return true;
}

export function customerCancelBlockedReason(order) {
  if (!order) return '';
  const status = String(order.legacyStatus || order.status || '').toLowerCase();
  if (!CANCELLABLE_STATUSES.has(status)) {
    return 'لا يمكن إلغاء الطلب بعد تأكيد المتجر';
  }
  if (isDigitalPaymentMethod(order.paymentMethod)) {
    return 'لا يمكن إلغاء الطلب بعد الدفع الإلكتروني';
  }
  return '';
}
