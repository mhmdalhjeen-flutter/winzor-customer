import React from 'react';
import { X, AlertTriangle } from 'lucide-react';

export default function DeliveryPendingOrdersDialog({ open, onContinue, onCancel }) {
  if (!open) return null;

  return (
    <div
      className="delivery-pending-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delivery-pending-title"
    >
      <button type="button" className="delivery-pending-dialog__backdrop" onClick={onCancel} aria-label="إغلاق" />
      <div className="delivery-pending-dialog__panel" dir="rtl">
        <button type="button" className="delivery-pending-dialog__close" onClick={onCancel} aria-label="إغلاق">
          <X size={16} />
        </button>

        <span className="delivery-pending-dialog__icon" aria-hidden>
          <AlertTriangle size={22} strokeWidth={2.2} />
        </span>

        <h3 id="delivery-pending-title" className="delivery-pending-dialog__title">
          لديك طلبات أخرى لم تُؤكَّد بعد
        </h3>

        <p className="delivery-pending-dialog__body">
          لا تزال لديك عناصر في السلة أو طلبات لم تُؤكَّد بعد.
          إذا تابعت الآن، ستشمل رحلة التوصيل فقط الطلبات التي تم تأكيدها مسبقاً
          بخيار «التوصيل عبر الدليفري».
          يمكنك تأكيد الطلبات المتبقية لاحقاً، لكنها لن تُضاف إلى هذه الرحلة.
        </p>

        <div className="delivery-pending-dialog__actions">
          <button type="button" className="delivery-pending-dialog__btn delivery-pending-dialog__btn--primary" onClick={onContinue}>
            متابعة
          </button>
          <button type="button" className="delivery-pending-dialog__btn delivery-pending-dialog__btn--ghost" onClick={onCancel}>
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}
