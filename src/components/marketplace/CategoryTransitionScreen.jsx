import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { getCategoryColors } from '../../utils/categoryColors';

export const CATEGORY_TRANSITION_MS = 2500;
export const CATEGORY_TRANSITION_SECONDS = 3;

import { BRAND_LOGO_256 } from '../../utils/brandAssets';

const WINGOLD_HERO_IMAGE = BRAND_LOGO_256;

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

function CountdownRing({ seconds, durationMs }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="category-transition-screen__countdown" aria-live="polite" aria-atomic="true">
      <svg className="category-transition-screen__ring" viewBox="0 0 80 80" aria-hidden>
        <circle
          className="category-transition-screen__ring-track"
          cx="40"
          cy="40"
          r={radius}
        />
        <motion.circle
          className="category-transition-screen__ring-progress"
          cx="40"
          cy="40"
          r={radius}
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: 0 }}
          transition={{ duration: durationMs / 1000, ease: 'linear' }}
        />
      </svg>
      <AnimatePresence mode="wait">
        <motion.span
          key={seconds}
          className="category-transition-screen__countdown-num"
          initial={{ opacity: 0, scale: 0.72, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 1.08, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {seconds}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

export default function CategoryTransitionScreen({ category, visible, onDismiss }) {
  const timerRef = useRef(null);
  const tickRef = useRef(null);
  const dismissedRef = useRef(false);
  const [secondsLeft, setSecondsLeft] = useState(CATEGORY_TRANSITION_SECONDS);

  const colors = getCategoryColors(category?.name, category?.id);
  const welcome = buildWelcomeMessage(category?.name);

  const dismiss = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (tickRef.current) {
      window.clearInterval(tickRef.current);
      tickRef.current = null;
    }
    onDismiss?.();
  }, [onDismiss]);

  useEffect(() => {
    if (!visible) {
      dismissedRef.current = false;
      setSecondsLeft(CATEGORY_TRANSITION_SECONDS);
      return undefined;
    }

    dismissedRef.current = false;
    setSecondsLeft(CATEGORY_TRANSITION_SECONDS);

    tickRef.current = window.setInterval(() => {
      setSecondsLeft((value) => (value > 1 ? value - 1 : 1));
    }, CATEGORY_TRANSITION_MS / CATEGORY_TRANSITION_SECONDS);

    timerRef.current = window.setTimeout(dismiss, CATEGORY_TRANSITION_MS);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (tickRef.current) window.clearInterval(tickRef.current);
    };
  }, [visible, dismiss, category?.name, category?.id]);

  return (
    <AnimatePresence>
      {visible && category && (
        <motion.div
          className="category-transition-screen"
          role="status"
          aria-live="polite"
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
        >
          <div className="category-transition-screen__bg" aria-hidden>
            <span className="category-transition-screen__orb category-transition-screen__orb--1" />
            <span className="category-transition-screen__orb category-transition-screen__orb--2" />
            <span className="category-transition-screen__orb category-transition-screen__orb--3" />
            <span className="category-transition-screen__glow" />
          </div>

          <motion.div
            className="category-transition-screen__content"
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28, delay: 0.04 }}
          >
            <div className="category-transition-screen__hero">
              <motion.div
                className="category-transition-screen__hero-glow"
                animate={{ scale: [1, 1.08, 1], opacity: [0.55, 0.85, 0.55] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                aria-hidden
              />
              <motion.img
                src={WINGOLD_HERO_IMAGE}
                alt=""
                className="category-transition-screen__hero-logo"
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              />
              {category.icon ? (
                <motion.div
                  className="category-transition-screen__hero-badge"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.12, duration: 0.35 }}
                >
                  <img src={category.icon} alt="" className="category-transition-screen__hero-badge-img" />
                </motion.div>
              ) : (
                <motion.span
                  className="category-transition-screen__hero-badge category-transition-screen__hero-badge--fallback"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.12, duration: 0.35 }}
                  aria-hidden
                >
                  <Sparkles size={18} strokeWidth={2.2} />
                </motion.span>
              )}
            </div>

            <p className="category-transition-screen__eyebrow">WinGold Reels</p>
            <h2 className="category-transition-screen__title">{welcome}</h2>
            <p className="category-transition-screen__next-label">الانتقال للنوع التالي</p>
            {category.name && (
              <p className="category-transition-screen__subtitle">{category.name}</p>
            )}

            <CountdownRing seconds={secondsLeft} durationMs={CATEGORY_TRANSITION_MS} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
