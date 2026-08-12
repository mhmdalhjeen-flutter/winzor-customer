import React, { useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, ChevronLeft } from 'lucide-react';
import { getCategoryColors } from '../../utils/categoryColors';

const DISMISS_MS = 2600;

export function buildWelcomeMessage(categoryName) {
  const name = (categoryName || '').trim();
  if (!name) return 'قسم جديد';

  const lower = name.toLowerCase();
  if (lower.includes('منظف')) return 'مرحباً بك في عالم المنظفات';
  if (lower.includes('ملابس') || lower.includes('أزياء')) return 'مرحباً بك في عالم الأزياء';
  if (lower.includes('ذهب') || lower.includes('مجوهر')) return 'مرحباً بك في عالم الذهب';
  if (lower.includes('مطعم') || lower.includes('مأكول')) return 'مرحباً بك في عالم المذاقات';
  if (lower.includes('إلكترون')) return 'مرحباً بك في عالم التقنية';
  if (lower.includes('جمال') || lower.includes('عطر')) return 'مرحباً بك في عالم الجمال';
  if (lower.includes('منزل') || lower.includes('أثاث')) return 'مرحباً بك في عالم المنزل';
  if (lower.includes('رياض')) return 'مرحباً بك في عالم الرياضة';

  return `مرحباً بك في عالم ${name}`;
}

export default function CategoryTransitionScreen({ category, visible, onDismiss }) {
  const timerRef = useRef(null);
  const colors = getCategoryColors(category?.name, category?.id);
  const welcome = buildWelcomeMessage(category?.name);

  const dismiss = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onDismiss?.();
  }, [onDismiss]);

  useEffect(() => {
    if (!visible) return undefined;
    timerRef.current = window.setTimeout(dismiss, DISMISS_MS);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [visible, dismiss, category?.name]);

  return (
    <AnimatePresence>
      {visible && category && (
        <motion.div
          className="category-transition-screen"
          role="dialog"
          aria-modal="true"
          aria-label={welcome}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28 }}
          style={{
            '--cat-bg': colors.bg,
            '--cat-text': colors.text,
            '--cat-border': colors.border,
            '--cat-accent': colors.accent,
          }}
          onClick={dismiss}
        >
          <div className="category-transition-screen__bg" aria-hidden>
            <span className="category-transition-screen__orb category-transition-screen__orb--1" />
            <span className="category-transition-screen__orb category-transition-screen__orb--2" />
            <span className="category-transition-screen__orb category-transition-screen__orb--3" />
          </div>

          <motion.div
            className="category-transition-screen__content"
            initial={{ opacity: 0, y: 28, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26, delay: 0.06 }}
            onClick={(e) => e.stopPropagation()}
          >
            {category.icon ? (
              <div className="category-transition-screen__icon-wrap">
                <img src={category.icon} alt="" className="category-transition-screen__icon" />
              </div>
            ) : (
              <div className="category-transition-screen__icon-wrap category-transition-screen__icon-wrap--fallback">
                <Sparkles size={32} strokeWidth={2.2} />
              </div>
            )}

            <p className="category-transition-screen__eyebrow">انتقال إلى قسم جديد</p>
            <h2 className="category-transition-screen__title">{welcome}</h2>
            {category.name && (
              <p className="category-transition-screen__subtitle">{category.name}</p>
            )}

            <div className="category-transition-screen__progress" aria-hidden>
              <motion.span
                className="category-transition-screen__progress-bar"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: DISMISS_MS / 1000, ease: 'linear' }}
              />
            </div>

            <button type="button" className="category-transition-screen__skip" onClick={dismiss}>
              <span>متابعة التصفح</span>
              <ChevronLeft size={16} strokeWidth={2.4} />
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
