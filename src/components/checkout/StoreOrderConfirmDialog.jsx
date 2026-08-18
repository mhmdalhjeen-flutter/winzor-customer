import React from 'react';
import { createPortal } from 'react-dom';
import { X, PackageCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import '../../styles/infoDialogs.css';

/** Store order confirmation — exact Arabic copy (RTL). */
export default function StoreOrderConfirmDialog({
  open,
  onConfirm,
  onReview,
  loading = false,
  title = 'تأكيد الطلب',
  body = 'سيتم إرسال هذا الطلب إلى المتجر للمراجعة. وإذا طلبت عناصر أخرى من نفس المتجر لاحقًا، فسيتم إنشاء طلب جديد ومستقل، ولن تتم إضافته إلى هذا الطلب.',
  confirmLabel = 'إرسال الطلب',
  cancelLabel = 'مراجعة الطلب',
  variant = 'default',
}) {
  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className={`store-order-confirm-dialog${variant === 'closed' ? ' store-order-confirm-dialog--closed' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="store-order-confirm-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="store-order-confirm-dialog__backdrop"
            onClick={loading ? undefined : onReview}
          />
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="store-order-confirm-dialog__panel"
            dir="rtl"
          >
            <button
              type="button"
              className="store-order-confirm-dialog__close"
              onClick={onReview}
              disabled={loading}
              aria-label="إغلاق"
            >
              <X size={16} />
            </button>

            <div className="store-order-confirm-dialog__header">
              <span className="store-order-confirm-dialog__header-icon" aria-hidden>
                <PackageCheck size={18} strokeWidth={2.5} />
              </span>
              <h3 id="store-order-confirm-title" className="store-order-confirm-dialog__title">
                {title}
              </h3>
            </div>

            <p className="store-order-confirm-dialog__body">
              {body}
            </p>

            <div className="store-order-confirm-dialog__actions">
              <button
                type="button"
                className="store-order-confirm-dialog__btn store-order-confirm-dialog__btn--primary"
                onClick={onConfirm}
                disabled={loading}
              >
                {confirmLabel}
              </button>
              <button
                type="button"
                className="store-order-confirm-dialog__btn store-order-confirm-dialog__btn--ghost"
                onClick={onReview}
                disabled={loading}
              >
                {cancelLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
