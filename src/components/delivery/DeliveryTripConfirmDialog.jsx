import React from 'react';
import { X, Truck, Store, Package, Coins } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatPrice } from '../../utils/currency';

/**
 * Final delivery trip confirmation — exact Arabic copy (RTL).
 * Shown before confirming even if other cart orders are still open.
 */
export default function DeliveryTripConfirmDialog({
  open,
  onConfirm,
  onReview,
  companyName = '',
  storeCount = 0,
  orderCount = 0,
  feeTotal = 0,
  feeCurrency = 'ILS',
}) {
  return (
    <AnimatePresence>
      {open && (
        <div
          className="delivery-trip-confirm-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delivery-trip-confirm-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="delivery-trip-confirm-dialog__backdrop"
            onClick={onReview}
          />
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="delivery-trip-confirm-dialog__panel"
            dir="rtl"
          >
            <button
              type="button"
              className="delivery-trip-confirm-dialog__close"
              onClick={onReview}
              aria-label="إغلاق"
            >
              <X size={16} />
            </button>

            <div className="delivery-trip-confirm-dialog__header">
              <span className="delivery-trip-confirm-dialog__header-icon" aria-hidden>
                <Truck size={18} strokeWidth={2.5} />
              </span>
              <h3 id="delivery-trip-confirm-title" className="delivery-trip-confirm-dialog__title">
                تأكيد طلب التوصيل
              </h3>
            </div>

            <div className="delivery-trip-confirm-dialog__body">
              <p>هذه هي الخطوة الأخيرة لطلب التوصيل.</p>
              <p>
                تأكد من أنك أضفت جميع الطلبات التي ترغب في استلامها مع هذه الرحلة، لأن أي طلب تؤكده لاحقًا سيحتاج إلى رحلة توصيل جديدة وقد تترتب عليه رسوم توصيل إضافية.
              </p>
            </div>

            <ul className="delivery-trip-confirm-dialog__stats" aria-label="ملخص الرحلة">
              <li>
                <Store size={15} />
                <span>عدد المتاجر</span>
                <strong>{storeCount}</strong>
              </li>
              <li>
                <Package size={15} />
                <span>عدد الطلبات</span>
                <strong>{orderCount}</strong>
              </li>
              <li>
                <Truck size={15} />
                <span>شركة التوصيل</span>
                <strong>{companyName || '—'}</strong>
              </li>
              <li>
                <Coins size={15} />
                <span>رسوم التوصيل</span>
                <strong>{formatPrice(feeTotal, feeCurrency)}</strong>
              </li>
            </ul>

            <div className="delivery-trip-confirm-dialog__actions">
              <button
                type="button"
                className="delivery-trip-confirm-dialog__btn delivery-trip-confirm-dialog__btn--primary"
                onClick={onConfirm}
              >
                تأكيد التوصيل
              </button>
              <button
                type="button"
                className="delivery-trip-confirm-dialog__btn delivery-trip-confirm-dialog__btn--ghost"
                onClick={onReview}
              >
                مراجعة الطلبات
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
