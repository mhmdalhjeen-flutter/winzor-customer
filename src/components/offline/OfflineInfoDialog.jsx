import React from 'react';
import { X, WifiOff } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import '../../styles/infoDialogs.css';

export default function OfflineInfoDialog({
  open,
  onUnderstood,
  onNeverAgain,
}) {
  return (
    <AnimatePresence>
      {open && (
        <div
          className="welcome-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="offline-info-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="welcome-dialog__backdrop"
          />
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="welcome-dialog__panel"
            dir="rtl"
          >
            <button
              type="button"
              className="welcome-dialog__close"
              onClick={onUnderstood}
              aria-label="إغلاق"
            >
              <X size={16} />
            </button>

            <div className="welcome-dialog__header">
              <span className="welcome-dialog__header-icon" aria-hidden>
                <WifiOff size={18} strokeWidth={2.5} />
              </span>
              <h3 id="offline-info-title" className="welcome-dialog__title">
                العمل بدون إنترنت
              </h3>
            </div>

            <p className="welcome-dialog__body">
              يمكنك متابعة تصفح ما سبق تحميله، كما يمكنك إنشاء الطلبات حتى بدون اتصال بالإنترنت، وسيتم إرسالها تلقائياً عند عودة الاتصال.
            </p>

            <div className="welcome-dialog__actions">
              <button
                type="button"
                className="welcome-dialog__btn welcome-dialog__btn--primary"
                onClick={onUnderstood}
              >
                فهمت
              </button>
              <button
                type="button"
                className="welcome-dialog__btn welcome-dialog__btn--ghost"
                onClick={onNeverAgain}
              >
                لا تظهر مرة أخرى
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
