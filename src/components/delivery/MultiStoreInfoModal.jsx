import React from 'react';
import { ShoppingBag } from 'lucide-react';
import CheckoutResponsiveDialog from '../checkout/CheckoutResponsiveDialog';

export default function MultiStoreInfoModal({ open, onClose }) {
  return (
    <CheckoutResponsiveDialog
      open={open}
      title="🛍️ طلب من عدة متاجر"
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
      <div className="dc-multi-store-modal">
        <span className="dc-multi-store-modal__icon" aria-hidden>
          <ShoppingBag size={28} strokeWidth={2} />
        </span>
        <p>
          يمكنك طلب أكثر من طلب من متاجر مختلفة واختيار طريقة التوصيل نفسها (الدلفري)،
          وتأكيد الطلبات كلها من المتاجر، ثم بعدها إتمام طلب الدلفري،
          فتأتي الطلبات مع نفس السائق وفي نفس الرحلة.
        </p>
      </div>
    </CheckoutResponsiveDialog>
  );
}
