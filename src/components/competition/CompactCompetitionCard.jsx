import React, { useState } from 'react';
import { Trophy } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFeaturedCompetitions } from '../../hooks/useFeaturedCompetitions';
import { useSecondTick } from '../../hooks/useSecondTick';
import { resolveImageUrl } from '../../utils/mediaUrl';
import { formatCompetitionCountdown } from '../CompetitionCountdownLabel';
import CompetitionDetailDialog from './CompetitionDetailDialog';
import CompetitionDrawDayCard from './CompetitionDrawDayCard';
import { shouldShowDrawDayCard } from '../../utils/competitionDraw';

export default function CompactCompetitionCard() {
  const { user, updateUser } = useAuth();
  const { data: featured = [], isLoading } = useFeaturedCompetitions();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [competition, setCompetition] = useState(null);

  const active = featured.find((c) => c && c._id && !c.hasEnded) || null;

  const showCountdown = Boolean(active?.endDate) && !active?.hasEnded;
  useSecondTick(showCountdown);

  if (isLoading && !active) {
    return (
      <div className="h-[5.5rem] rounded-2xl bg-gray-100 animate-pulse" aria-hidden />
    );
  }

  if (!active) return null;

  const hasJoined = active.joined || active.hasJoined;
  const userPoints = user?.points ?? 0;
  const eligible = userPoints >= (active.minPoints || 0);
  const imageSrc = resolveImageUrl(active.prizeImage || active.image, { width: 120 });
  const countdown = formatCompetitionCountdown(active.endDate);

  const openDialog = () => {
    setCompetition(active);
    setDialogOpen(true);
  };

  const handleUpdate = (updated, pts) => {
    setCompetition(updated);
    if (pts != null) updateUser({ points: pts });
  };

  if (shouldShowDrawDayCard(active)) {
    return (
      <>
        <CompetitionDrawDayCard drawLink={active.drawLink} embedded />
        <CompetitionDetailDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          competition={competition || active}
          userPoints={userPoints}
          onUpdate={handleUpdate}
        />
      </>
    );
  }

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={openDialog}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') openDialog(); }}
        className="group w-full text-right rounded-2xl border border-purple-100/80 bg-gradient-to-l from-[#1e1638] via-[#2a1545] to-[#4c1d40]/90 p-3 shadow-md shadow-purple-950/10 active:scale-[0.99] transition-transform cursor-pointer"
        dir="rtl"
      >
        <div className="flex items-center gap-3">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-white/5">
            {imageSrc ? (
              <img
                src={imageSrc}
                alt={active.title}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-amber-300/80">
                <Trophy size={22} />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[10px] font-black text-purple-200/80">مسابقة نشطة</p>
            <h3 className="text-sm font-black text-white leading-snug line-clamp-1">{active.title}</h3>
            <p className="text-[10px] font-bold text-amber-200/90">
              متبقي {countdown}
            </p>
          </div>
        </div>

        <div className="mt-2.5 pt-2.5 border-t border-white/10">
          {eligible ? (
            <span className="flex w-full items-center justify-center rounded-xl bg-gradient-to-l from-amber-400 to-amber-500 py-2 text-xs font-black text-amber-950 shadow-sm pointer-events-none">
              {hasJoined ? 'زيادة الفرصة' : 'دخول السحب'}
            </span>
          ) : (
            <span className="block text-center text-[10px] font-bold text-amber-200/80 py-1">
              تحتاج {(active.minPoints || 0) - userPoints} نقطة للمشاركة
            </span>
          )}
        </div>
      </div>

      <CompetitionDetailDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        competition={competition || active}
        userPoints={userPoints}
        onUpdate={handleUpdate}
      />
    </>
  );
}
