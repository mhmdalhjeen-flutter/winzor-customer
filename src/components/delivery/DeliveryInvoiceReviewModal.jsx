import React from 'react';
import { Receipt } from 'lucide-react';
import { formatPrice } from '../../utils/currency';
import CheckoutResponsiveDialog from '../checkout/CheckoutResponsiveDialog';

export default function DeliveryInvoiceReviewModal({
  open,
  onClose,
  feeBreakdown,
  orders = [],
}) {
  if (!feeBreakdown?.lines?.length) return null;

  const [mainLine, ...subLines] = feeBreakdown.lines;
  const currency = feeBreakdown.currency || 'ILS';

  return (
    <CheckoutResponsiveDialog
      open={open}
      title="مراجعة فاتورة الدلفري"
      onClose={onClose}
      footer={(
        <button
          type="button"
          className="cr-dialog__btn cr-dialog__btn--primary dc-modal-btn-full"
          onClick={onClose}
        >
          حسناً
        </button>
      )}
    >
      <div className="dc-invoice-modal">
        <div className="dc-invoice-modal__head">
          <Receipt size={18} aria-hidden />
          <span>تفاصيل رسوم التوصيل</span>
        </div>

        <div className="dc-invoice-modal__section">
          <div className="dc-invoice-modal__row dc-invoice-modal__row--main">
            <span>الطلب الرئيسي</span>
            <strong>{formatPrice(mainLine?.amount ?? 0, currency)}</strong>
          </div>
          {orders[0]?.storeName && (
            <p className="dc-invoice-modal__sub">{orders[0].storeName}</p>
          )}
        </div>

        {subLines.length > 0 && (
          <div className="dc-invoice-modal__section">
            <h4 className="dc-invoice-modal__subtitle">الطلبات الفرعية</h4>
            <ul className="dc-invoice-modal__list">
              {subLines.map((line, index) => {
                const order = orders[line.index - 1] || orders[index + 1];
                const label = order?.storeName || line.label;
                return (
                  <li key={line.index} className="dc-invoice-modal__row">
                    <span>{label}</span>
                    <strong>{formatPrice(line.amount, currency)}</strong>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="dc-invoice-modal__divider" aria-hidden />

        <div className="dc-invoice-modal__row dc-invoice-modal__row--total">
          <span>المجموع النهائي</span>
          <strong>{formatPrice(feeBreakdown.total, currency)}</strong>
        </div>
      </div>
    </CheckoutResponsiveDialog>
  );
}
