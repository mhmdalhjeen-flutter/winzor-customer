import React from 'react';
import { X, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import '../../styles/infoDialogs.css';

/**
 * Welcome / About WinGold dialog — exact Arabic copy (RTL).
 * @param {'auto'|'about'} variant — auto: first-login buttons; about: single close
 */
export default function WelcomeDialog({
  open,
  onUnderstood,
  onNeverAgain,
  onClose,
  variant = 'auto',
}) {
  const isAbout = variant === 'about';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="welcome-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-dialog-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="welcome-dialog__backdrop"
            onClick={isAbout ? onClose : undefined}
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
              onClick={isAbout ? onClose : onUnderstood}
              aria-label="إغلاق"
            >
              <X size={16} />
            </button>

            <div className="welcome-dialog__header">
              <span className="welcome-dialog__header-icon" aria-hidden>
                <Sparkles size={18} strokeWidth={2.5} />
              </span>
              <h3 id="welcome-dialog-title" className="welcome-dialog__title">
                مرحبًا بك في WinGold 👋
              </h3>
            </div>

            <p className="welcome-dialog__body">
              يربطك WinGold بالمتاجر وشركات التوصيل، ويجعل عملية الطلب أسهل وأسرع. وإذا واجهت أي مشكلة أثناء الطلب أو التوصيل، يمكنك التواصل مع فريق الدعم وسنعمل على مساعدتك.
            </p>

            <div className="welcome-dialog__actions">
              {isAbout ? (
                <button
                  type="button"
                  className="welcome-dialog__btn welcome-dialog__btn--primary"
                  onClick={onClose}
                >
                  فهمت
                </button>
              ) : (
                <>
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
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
