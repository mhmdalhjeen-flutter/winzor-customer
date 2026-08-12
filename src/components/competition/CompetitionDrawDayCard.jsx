import React from 'react';
import { motion } from 'framer-motion';
import { Radio, ExternalLink } from 'lucide-react';

export default function CompetitionDrawDayCard({
  drawLink,
  embedded = false,
  className = '',
  onWatchClick,
}) {
  const containerClass = embedded
    ? 'relative w-full'
    : 'max-w-4xl mx-auto relative';

  const handleWatch = (event) => {
    if (onWatchClick) {
      event.preventDefault();
      onWatchClick();
      return;
    }
    if (drawLink) {
      window.open(drawLink, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={`${containerClass} ${className}`.trim()}
    >
      <motion.div
        className="competition-draw-day-card"
        animate={{
          boxShadow: [
            '0 0 20px rgba(251, 191, 36, 0.35), 0 0 40px rgba(239, 68, 68, 0.2)',
            '0 0 32px rgba(251, 191, 36, 0.55), 0 0 56px rgba(239, 68, 68, 0.35)',
            '0 0 20px rgba(251, 191, 36, 0.35), 0 0 40px rgba(239, 68, 68, 0.2)',
          ],
        }}
        transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}
      >
        <div className="competition-draw-day-card__glow" aria-hidden />
        <div className="competition-draw-day-card__content">
          <div className="competition-draw-day-card__icon-wrap">
            <Radio size={28} strokeWidth={2.4} />
          </div>
          <h2 className="competition-draw-day-card__title">اليوم السحب على الجوائز</h2>
          <p className="competition-draw-day-card__subtitle">شاهد مباشر</p>
          {drawLink ? (
            <a
              href={drawLink}
              target="_blank"
              rel="noopener noreferrer"
              className="competition-draw-day-card__btn"
              onClick={handleWatch}
            >
              <ExternalLink size={16} strokeWidth={2.4} />
              الانتقال للمشاهدة
            </a>
          ) : (
            <p className="competition-draw-day-card__no-link">سيتم إعلان رابط البث قريباً</p>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
