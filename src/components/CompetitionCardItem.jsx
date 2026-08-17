import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Trophy, Coins, AlertTriangle,
  Sparkles, ExternalLink,
} from 'lucide-react';
import { resolveImageUrl } from '../utils/mediaUrl';
import { useSecondTick } from '../hooks/useSecondTick';
import { formatCompetitionCountdown } from './CompetitionCountdownLabel';
import CompetitionDetailDialog from './competition/CompetitionDetailDialog';
import CompetitionDrawDayCard from './competition/CompetitionDrawDayCard';
import { shouldShowDrawDayCard } from '../utils/competitionDraw';
import { getCompetitionCardBackgroundStyle } from '../utils/competitionCardBackground';

const getRemaining = (endDate) => {
  if (!endDate) return null;
  const diff = new Date(endDate) - new Date();
  if (diff <= 0) return { days: 0, hours: 0, ended: true };
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  return { days, hours, ended: false };
};

function CompetitionCountdownBadge({ endDate }) {
  const time = formatCompetitionCountdown(endDate);
  const parts = time.split(' و ');
  const daysPart = parts.length > 1 ? parts[0] : null;
  const clockPart = parts.length > 1 ? parts[1] : parts[0];

  return (
    <div className="competition-countdown-badge" aria-label={`متبقي ${time}`}>
      <span className="competition-countdown-badge__label">متبقي</span>
      {daysPart && (
        <span className="competition-countdown-badge__days">{daysPart}</span>
      )}
      <span className="competition-countdown-badge__clock">{clockPart}</span>
    </div>
  );
}

export default function CompetitionCardItem({
  competition: initialCompetition,
  userPoints: initialUserPoints = 0,
  embedded = false,
  onUpdate,
}) {
  const [competition, setCompetition] = useState(initialCompetition);
  const [userPoints, setUserPoints] = useState(initialUserPoints);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    if (initialCompetition) setCompetition(initialCompetition);
  }, [initialCompetition]);

  useEffect(() => {
    setUserPoints(initialUserPoints);
  }, [initialUserPoints]);

  const showCountdown = Boolean(competition?.endDate) && !competition?.hasEnded;
  useSecondTick(showCountdown);

  if (!competition) return null;

  const containerClass = embedded
    ? 'relative w-full'
    : 'max-w-4xl mx-auto relative';

  const remaining = getRemaining(competition.endDate);
  const hasEnded = competition.hasEnded || remaining?.ended;
  const hasJoined = competition.joined || competition.hasJoined;

  const eligible = userPoints >= (competition.minPoints || 0);
  const missingPoints = Math.max(0, (competition.minPoints || 0) - userPoints);

  const prizeImage = competition.prizeImage || competition.image;
  const prizeImageSrc = resolveImageUrl(prizeImage, { width: 200 });
  const prizeName = competition.prizeName || competition.title;
  const cardBackgroundStyle = getCompetitionCardBackgroundStyle(competition, { embedded });

  const openDialog = () => {
    setDialogOpen(true);
  };

  const handleUpdate = (updated, pts) => {
    if (updated) setCompetition(updated);
    if (pts != null) setUserPoints(pts);
    onUpdate?.(updated, pts);
  };

  if (shouldShowDrawDayCard(competition)) {
    return (
      <CompetitionDrawDayCard
        drawLink={competition.drawLink}
        embedded={embedded}
      />
    );
  }

  if (hasEnded) {
    const endedShellClass = embedded
      ? 'home-competition-card home-competition-card--ended relative overflow-hidden rounded-[20px] border-2 p-3'
      : 'relative overflow-hidden rounded-[20px] border-2 border-yellow-400/70 bg-gradient-to-br from-yellow-500/20 via-amber-600/25 to-purple-900/50 p-3';

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={containerClass}
      >
        <motion.div
          animate={{
            boxShadow: embedded
              ? [
                  '0 0 20px rgba(196, 160, 85, 0.35)',
                  '0 0 36px rgba(196, 160, 85, 0.55)',
                  '0 0 20px rgba(196, 160, 85, 0.35)',
                ]
              : [
                  '0 0 24px rgba(250, 204, 21, 0.35)',
                  '0 0 48px rgba(250, 204, 21, 0.65)',
                  '0 0 24px rgba(250, 204, 21, 0.35)',
                ],
          }}
          transition={{ repeat: Infinity, duration: 2.5, ease: 'easeInOut' }}
          className={endedShellClass}
          style={cardBackgroundStyle || undefined}
        >
          <div className="relative flex items-center gap-3 text-center">
            <div className={`shrink-0 w-14 h-14 rounded-xl overflow-hidden border-2 ${embedded ? 'home-competition-card__thumb' : 'border-yellow-300/80'}`}>
              {prizeImageSrc ? (
                <img src={prizeImageSrc} alt={prizeName} loading="lazy" className="w-full h-full object-cover" />
              ) : (
                <div className={`w-full h-full flex items-center justify-center ${embedded ? 'home-competition-card__thumb-fallback' : 'bg-yellow-500/20 text-yellow-200'}`}>
                  <Trophy size={24} />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0 text-right space-y-1">
              <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black border ${embedded ? 'home-competition-card__badge' : 'bg-yellow-400/20 text-yellow-200 border-yellow-400/30'}`}>
                <Sparkles size={10} /> تم إعلان الفائز
              </div>
              <h2 className={`text-sm font-black line-clamp-2 ${embedded ? 'home-competition-card__title' : 'text-white'}`}>{prizeName}</h2>
              {competition.drawLink && (
                <a
                  href={competition.drawLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1 text-[10px] font-black ${embedded ? 'home-competition-card__link' : 'text-amber-300'}`}
                >
                  <ExternalLink size={12} /> مشاهدة السحب
                </a>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    );
  }

  const activeShellClass = embedded
    ? 'home-competition-card relative rounded-[16px] p-2.5 flex flex-col shadow-lg'
    : 'relative bg-gradient-to-br from-[#1e1638] via-[#2a1545] to-[#7f1d1d]/80 border border-white/15 rounded-[16px] p-2.5 flex flex-col shadow-lg shadow-purple-950/20';

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className={`${activeShellClass} ${containerClass}`}
        style={cardBackgroundStyle || undefined}
      >
        {showCountdown && (
          <div className="absolute top-2 left-2 z-10">
            <CompetitionCountdownBadge endDate={competition.endDate} />
          </div>
        )}

        <div className="flex items-stretch gap-2.5 flex-1 min-h-0">
          <div className={`w-[20%] min-w-[3.25rem] max-w-[4rem] shrink-0 rounded-lg overflow-hidden self-stretch ${embedded ? 'home-competition-card__thumb' : 'border border-white/20 bg-white/5'}`}>
            {prizeImageSrc ? (
              <img
                src={prizeImageSrc}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover min-h-[3.5rem]"
                alt={competition.title}
              />
            ) : (
              <div className={`w-full h-full min-h-[3.5rem] flex items-center justify-center ${embedded ? 'home-competition-card__thumb-fallback' : 'text-amber-300/90'}`}>
                <Trophy size={22} />
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
            <h2 className={`text-xs sm:text-sm font-black leading-snug line-clamp-2 ${embedded ? 'home-competition-card__title' : 'text-white'}`}>
              {competition.title}
            </h2>

            <div className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] sm:text-[11px] font-bold ${embedded ? 'home-competition-card__meta' : 'text-white/85'}`}>
              <span className="flex items-center gap-1">
                <Coins size={11} className={`shrink-0 ${embedded ? 'home-competition-card__icon' : 'text-amber-300'}`} />
                {competition.pointsPerEntry} نقطة / فرصة
              </span>
            </div>
          </div>
        </div>

        <div className={`mt-2 pt-2 ${embedded ? 'home-competition-card__footer' : 'border-t border-white/10'}`}>
          {eligible ? (
            <button
              type="button"
              onClick={openDialog}
              className="competition-enter-btn w-full px-3 py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all active:scale-[0.98]"
            >
              {hasJoined ? 'زيادة الفرصة' : 'المشاركة'}
            </button>
          ) : (
            <div className={`flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-2 rounded-lg border ${embedded ? 'home-competition-card__points-warning' : 'text-amber-200 bg-amber-500/15 border-amber-400/25'}`}>
              <AlertTriangle size={12} className="shrink-0" />
              تحتاج {missingPoints} نقطة إضافية
            </div>
          )}
        </div>
      </motion.div>

      <CompetitionDetailDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        competition={competition}
        userPoints={userPoints}
        onUpdate={handleUpdate}
      />
    </>
  );
}
