import React from 'react';
import { CheckCircle2, Loader2, Package } from 'lucide-react';
import { formatPrice } from '../../../utils/currency';
import { getPaymentMethodLabel } from '../../../utils/checkoutConstants';
import { getDisplayLabel as getPaymentDisplayLabel } from './CheckoutPaymentOptions';
import { getDisplayLabel as getDeliveryDisplayLabel } from './CheckoutDeliveryOptions';
import {
  isDigitalPaymentMethod,
  isSimplePaymentMethod,
  validatePaymentDraft,
} from '../../../utils/storePaymentHelpers';

export default function CheckoutReviewSummary({
  containers,
  grandTotal,
  draft,
  paymentComplete = false,
  deliveryComplete = false,
  onSubmit,
  submitting = false,
  submitError = null,
  submitDisabled = false,
  compact = false,
}) {
  const subtotal = grandTotal ?? containers.reduce((sum, c) => sum + (c.total || 0), 0);
  const itemCount = containers.reduce((sum, c) => sum + (c.items?.length || 0), 0);

  return (
    <aside className={`cr-summary-panel${compact ? ' cr-summary-panel--compact' : ''}`}>
      <div className="cr-summary-panel__head">
        <Package size={16} strokeWidth={2.2} aria-hidden />
        <h3>ملخص الطلب</h3>
        <span className="cr-summary-panel__count">{itemCount} منتج</span>
      </div>

      <div className="cr-summary-panel__rows">
        <div className="cr-summary-panel__row">
          <span>المجموع</span>
          <span>{formatPrice(subtotal, 'ILS')}</span>
        </div>
        <div className="cr-summary-panel__row">
          <span>التوصيل</span>
          <span className="cr-invoice__dash">—</span>
        </div>
      </div>

      <div className="cr-summary-panel__divider" aria-hidden />

      <div className="cr-summary-panel__total">
        <span>المجموع الكلي</span>
        <strong>{formatPrice(subtotal, 'ILS')}</strong>
      </div>

      {(paymentComplete || deliveryComplete) && (
        <ul className="cr-summary-panel__checklist" aria-label="حالة الطلب">
          <li className={paymentComplete ? 'cr-summary-panel__check--done' : ''}>
            {paymentComplete ? '✓' : '○'} الدفع
            {paymentComplete && draft?.paymentMethod && (
              <span>{getPaymentDisplayLabel(draft.paymentMethod) || getPaymentMethodLabel(draft.paymentMethod)}</span>
            )}
          </li>
          <li className={deliveryComplete ? 'cr-summary-panel__check--done' : ''}>
            {deliveryComplete ? '✓' : '○'} التوصيل
            {deliveryComplete && draft?.deliveryMethod && (
              <span>{getDeliveryDisplayLabel(draft.deliveryMethod)}</span>
            )}
          </li>
        </ul>
      )}

      {!compact && (
        <div className="cr-summary-panel__submit">
          {submitError && (
            <p className="cr-summary-panel__error" role="alert">{submitError}</p>
          )}
          <button
            type="button"
            className={[
              'cr-submit-btn',
              deliveryComplete && paymentComplete && 'cr-submit-btn--ready',
            ].filter(Boolean).join(' ')}
            onClick={onSubmit}
            disabled={submitDisabled || submitting}
          >
            {submitting ? (
              <Loader2 size={18} className="animate-spin" aria-hidden />
            ) : (
              <CheckCircle2 size={18} strokeWidth={2.2} aria-hidden />
            )}
            إتمام الطلب
          </button>
        </div>
      )}
    </aside>
  );
}

export function isCheckoutPaymentComplete(draft) {
  if (!draft?.paymentMethod) return false;
  if (isSimplePaymentMethod(draft.paymentMethod)) return true;
  if (isDigitalPaymentMethod(draft.paymentMethod)) {
    const hasReceipt = Boolean(draft.transferProofUrl || draft.transferProofPreview);
    const hasManual = Boolean(
      draft.transferSenderName?.trim() && draft.transferContactNumber?.trim(),
    );
    return hasReceipt || hasManual;
  }
  return false;
}

export function isCheckoutDeliveryComplete(draft, hasActiveSession) {
  if (!draft?.deliveryMethod) return false;
  if (draft.deliveryMethod === 'nearby') {
    return Boolean(draft.locationDetails?.trim());
  }
  if (draft.deliveryMethod === 'pickup') return true;
  if (draft.deliveryMethod === 'delivery') return hasActiveSession;
  return false;
}
