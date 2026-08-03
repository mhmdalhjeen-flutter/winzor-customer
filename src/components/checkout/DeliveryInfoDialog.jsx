import React, { useState } from 'react';
import { X, Package, Truck, Coins, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const INFO_POINTS = [
  {
    icon: Package,
    tone: 'blue',
    title: 'رحلة توصيل واحدة',
    body: 'يمكن جمع عدة طلبات من متاجر مختلفة في رحلة توصيل واحدة.',
  },
  {
    icon: Truck,
    tone: 'emerald',
    title: 'طلبات التوصيل فقط',
    body: 'تُضاف فقط الطلبات التي اخترت لها «التوصيل عبر الدليفري». الطلبات بالاستلام الذاتي أو «قريب من المتجر» لا تدخل الرحلة.',
  },
  {
    icon: Coins,
    tone: 'amber',
    title: 'تكلفة التوصيل',
    body: 'تتكوّن من سعر أساسي + رسوم إضافية عن كل طلب توصيل إضافي. يُحسب المبلغ النهائي تلقائياً قبل تأكيد رحلة التوصيل.',
  },
];

const TONE_CLASSES = {
  blue: 'bg-blue-50 text-blue-700 ring-blue-100',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100',
};

export default function DeliveryInfoDialog({ open, onContinue, onCancel }) {
  const [dontShowAgain, setDontShowAgain] = useState(false);

  const handleContinue = () => {
    onContinue(dontShowAgain);
    setDontShowAgain(false);
  };

  const handleCancel = () => {
    onCancel();
    setDontShowAgain(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="delivery-info-dialog" role="dialog" aria-modal="true" aria-labelledby="delivery-info-title">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="delivery-info-dialog__backdrop"
            onClick={handleCancel}
          />
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="delivery-info-dialog__panel"
            dir="rtl"
          >
            <button
              type="button"
              onClick={handleCancel}
              className="delivery-info-dialog__close"
              aria-label="إغلاق"
            >
              <X size={16} />
            </button>

            <div className="delivery-info-dialog__header">
              <span className="delivery-info-dialog__header-icon" aria-hidden>
                <Info size={18} strokeWidth={2.5} />
              </span>
              <div>
                <h3 id="delivery-info-title" className="delivery-info-dialog__title">
                  كيف يعمل نظام التوصيل؟
                </h3>
                <p className="delivery-info-dialog__subtitle">
                  اقرأ بسرعة قبل اختيار شركة التوصيل
                </p>
              </div>
            </div>

            <div className="delivery-info-dialog__body">
              {INFO_POINTS.map((item) => (
                <div key={item.title} className="delivery-info-dialog__point">
                  <span className={`delivery-info-dialog__point-icon ${TONE_CLASSES[item.tone]}`}>
                    <item.icon size={15} strokeWidth={2.5} />
                  </span>
                  <div className="delivery-info-dialog__point-text">
                    <p className="delivery-info-dialog__point-title">{item.title}</p>
                    <p className="delivery-info-dialog__point-body">{item.body}</p>
                  </div>
                </div>
              ))}
            </div>

            <label className="delivery-info-dialog__checkbox">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
              />
              <span>لا تُظهر هذا مرة أخرى</span>
            </label>

            <div className="delivery-info-dialog__actions">
              <button type="button" className="delivery-info-dialog__btn delivery-info-dialog__btn--primary" onClick={handleContinue}>
                متابعة
              </button>
              <button type="button" className="delivery-info-dialog__btn delivery-info-dialog__btn--ghost" onClick={handleCancel}>
                إلغاء
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
