/**
 * Replacement amounts, computed exactly the way the backend computes them in
 * `orderModification.service.resolveReplace`.
 *
 * The server stays authoritative — its preview is used whenever it answers —
 * but the customer picks replacements offline too, so the same numbers have to
 * be derivable on the device. Keeping one formula here is what stops the
 * offline screen from promising a different total than the one that lands.
 */

import { isDigitalPaymentMethod, normalizeOrderPaymentMethod } from './storePaymentHelpers';
import { getOrderItemSubtotal } from './orderHelpers';

export { normalizeOrderPaymentMethod };

export function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/** Line total for one chosen replacement, by quantity or by value. */
export function replacementLineTotal(row) {
  if (!row) return 0;
  if ((row.purchaseMethod || 'quantity') === 'price') {
    return roundMoney(row.requestedAmount ?? row.price ?? 0);
  }
  return roundMoney((Number(row.price) || 0) * (Number(row.quantity) || 0));
}

/** The unavailable items the store flagged, whichever shape the order uses. */
export function getUnavailableItems(order) {
  const mod = order?.modificationRequest;
  if (mod?.unavailableItems?.length) return mod.unavailableItems;

  const indexes = new Set((mod?.unavailableItemIndexes || []).map(Number));
  return (order?.items || [])
    .map((item, index) => (indexes.has(index) ? { ...item, index } : null))
    .filter(Boolean);
}

/** Credit the customer may spend on replacements: the removed items' value. */
export function getAvailableReplacementAmount(order) {
  const mod = order?.modificationRequest;
  if (mod?.availableReplacementAmount != null) {
    return roundMoney(mod.availableReplacementAmount);
  }
  return roundMoney(
    getUnavailableItems(order).reduce((sum, item) => sum + getOrderItemSubtotal(item), 0),
  );
}

/**
 * Every amount the replacement screen shows, derived locally.
 * @param {object} order the order being modified
 * @param {Array} draftItems rows from the replacement draft
 * @returns {{
 *   availableAmount: number, replacementTotal: number, keptTotal: number,
 *   newOrderTotal: number, remainingAmount: number, additionalNeeded: number,
 *   requiresDifferencePayment: boolean, lines: Array,
 * }}
 */
export function computeReplacementTotals(order, draftItems = []) {
  const unavailable = getUnavailableItems(order);
  const removedIndexes = new Set(unavailable.map((item) => Number(item.index)));

  const keptTotal = roundMoney(
    (order?.items || [])
      .filter((_, index) => !removedIndexes.has(index))
      .reduce((sum, item) => sum + getOrderItemSubtotal(item), 0),
  );

  const lines = draftItems.map((row) => ({ ...row, lineTotal: replacementLineTotal(row) }));
  const replacementTotal = roundMoney(lines.reduce((sum, row) => sum + row.lineTotal, 0));
  const availableAmount = getAvailableReplacementAmount(order);

  const newOrderTotal = roundMoney(keptTotal + replacementTotal);
  const totalPaidSoFar = order?.totalPaid
    ?? roundMoney(
      (order?.originalTotal != null ? Number(order.originalTotal) : Number(order?.total) || Number(order?.totalAmount) || 0)
      + (Number(order?.additionalPaymentAmount) || 0),
    );
  const paymentSurplus = roundMoney(Math.max(0, totalPaidSoFar - newOrderTotal));
  const digital = isDigitalPaymentMethod(order?.paymentMethod);
  const additionalNeeded = roundMoney(Math.max(0, replacementTotal - availableAmount));
  const electronicUnderBudget = digital
    && replacementTotal > 0
    && replacementTotal < availableAmount;

  return {
    lines,
    availableAmount,
    replacementTotal,
    keptTotal,
    newOrderTotal,
    remainingAmount: roundMoney(Math.max(0, availableAmount - replacementTotal)),
    additionalNeeded,
    requiresDifferencePayment: additionalNeeded > 0 && digital,
    electronicUnderBudget,
    minimumReplacementTotal: digital ? availableAmount : 0,
    originalTotal: order?.originalTotal ?? order?.total ?? order?.totalAmount ?? 0,
    totalPaidSoFar,
    paymentSurplus,
    hasPaymentSurplus: paymentSurplus > 0 && digital,
    refundAvailable: false,
  };
}

export const ELECTRONIC_UNDER_BUDGET_MESSAGE =
  'عند الدفع الإلكتروني يجب أن تكون قيمة البدائل مساوية أو أعلى من المبلغ المتاح للاستبدال — لا يُسترد الفرق تلقائياً.';
