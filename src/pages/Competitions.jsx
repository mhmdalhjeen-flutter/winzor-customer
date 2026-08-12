import React, { useState } from 'react';
import { Medal, Users, Clock, Loader2, CheckCircle2, Coins, Radio, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCompetitionsList } from '../hooks/useCompetitionsList';
import { useSecondTick } from '../hooks/useSecondTick';
import { resolveImageUrl, cloudinarySrcSet } from '../utils/mediaUrl';
import CompetitionCountdownLabel, { formatCompetitionCountdown } from '../components/CompetitionCountdownLabel';
import CompetitionDetailDialog from '../components/competition/CompetitionDetailDialog';
import { shouldShowDrawDayCard } from '../utils/competitionDraw';

const Competitions = () => {
  const [selected, setSelected] = useState(null);
  const { user, updateUser } = useAuth();
  const { data: list = [], isLoading, isError, refetch } = useCompetitionsList();
  const userPoints = user?.points ?? 0;
  useSecondTick(list.some((c) => c?.endDate && !c?.hasEnded));

  const handleUpdate = (updated, pts) => {
    if (updated) setSelected(updated);
    if (pts != null) updateUser({ points: pts });
  };

  return (
    <div className="pb-24 space-y-5 text-right" dir="rtl">
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-purple-700 via-indigo-700 to-violet-900 p-6 text-white">
        <div className="absolute -left-8 -top-8 w-32 h-32 bg-white/10 rounded-full blur-2xl" />
        <h1 className="text-2xl font-black flex items-center gap-2 relative z-10">
          <Medal size={28} className="text-yellow-300" /> صندوق المسابقات
        </h1>
        <p className="text-sm text-white/80 font-bold mt-1 relative z-10">انضم، تنافس، واربح جوائز حقيقية!</p>
        <p className="text-xs text-white/60 font-bold mt-2 relative z-10">نقاطك: {userPoints}</p>
      </div>

      {isLoading && (
        <div className="flex justify-center py-16"><Loader2 className="animate-spin text-primary" size={28} /></div>
      )}

      {isError && (
        <div className="text-center py-12 space-y-3">
          <p className="text-red-500 font-bold">تعذّر تحميل المسابقات</p>
          <button type="button" onClick={() => refetch()} className="text-sm font-black text-primary underline">
            إعادة المحاولة
          </button>
        </div>
      )}

      {!isLoading && !isError && list.length === 0 && (
        <p className="text-center text-gray-400 py-16 font-bold">لا مسابقات متاحة حالياً</p>
      )}

      {!isLoading && !isError && list.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((c) => {
            const isDrawDay = shouldShowDrawDayCard(c);

            if (isDrawDay) {
              return (
                <div
                  key={c._id}
                  className="competition-draw-day-card competition-draw-day-card--list"
                >
                  <div className="competition-draw-day-card__glow" aria-hidden />
                  <div className="competition-draw-day-card__content">
                    <div className="competition-draw-day-card__icon-wrap">
                      <Radio size={24} strokeWidth={2.4} />
                    </div>
                    <h3 className="competition-draw-day-card__title">{c.title}</h3>
                    <p className="competition-draw-day-card__headline">اليوم السحب على الجوائز</p>
                    <p className="competition-draw-day-card__subtitle">شاهد مباشر</p>
                    {c.drawLink ? (
                      <a
                        href={c.drawLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="competition-draw-day-card__btn"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ExternalLink size={16} strokeWidth={2.4} />
                        الانتقال للمشاهدة
                      </a>
                    ) : (
                      <p className="competition-draw-day-card__no-link">سيتم إعلان رابط البث قريباً</p>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelected(c)}
                      className="competition-draw-day-card__details-link"
                    >
                      تفاصيل المسابقة
                    </button>
                  </div>
                </div>
              );
            }

            return (
            <button
              key={c._id}
              type="button"
              onClick={() => setSelected(c)}
              className="text-right w-full bg-white rounded-[22px] border border-gray-100/80 shadow-sm overflow-hidden active:scale-[0.98] transition-all hover:shadow-md hover:border-purple-100 group"
            >
              <div className="flex items-stretch gap-3 p-3.5">
                <div className="flex-1 min-w-0 flex flex-col gap-2">
                  <div className="flex items-start gap-2">
                    <h3 className="flex-1 font-black text-[15px] leading-snug text-gray-900 line-clamp-2 group-hover:text-purple-700 transition-colors">
                      {c.title}
                    </h3>
                    {c.isFeatured && (
                      <span className="shrink-0 bg-amber-100 text-amber-800 text-[9px] font-black px-2 py-0.5 rounded-full">
                        ⭐
                      </span>
                    )}
                  </div>

                  {c.description && (
                    <p className="text-[11px] text-gray-500 leading-relaxed line-clamp-2">{c.description}</p>
                  )}

                  <div className="flex flex-wrap gap-1.5 mt-auto pt-0.5">
                    <span className="inline-flex items-center gap-1 rounded-xl bg-violet-50 px-2.5 py-1.5 text-[11px] font-black text-violet-700">
                      <Coins size={12} className="shrink-0" />
                      {c.minPoints}+ نقطة
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-xl bg-sky-50 px-2.5 py-1.5 text-[11px] font-black text-sky-700">
                      <Users size={12} className="shrink-0" />
                      {c.totalEntries ?? 0} مشاركة
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-xl border border-amber-200/80 bg-gradient-to-br from-amber-50 to-orange-50 px-2.5 py-1.5 text-[11px] font-black text-amber-800">
                      <Clock size={12} className="shrink-0 text-amber-600" />
                      <CompetitionCountdownLabel
                        time={formatCompetitionCountdown(c.endDate)}
                        inline
                      />
                    </span>
                  </div>

                  {(c.joined || c.hasJoined) && (
                    <span className="inline-flex w-fit items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-[10px] font-black text-green-700 border border-green-100">
                      <CheckCircle2 size={11} /> تم الانضمام
                    </span>
                  )}
                </div>

                <div className="relative shrink-0 w-[72px] h-[72px] sm:w-[80px] sm:h-[80px] rounded-[18px] overflow-hidden bg-gradient-to-br from-purple-100 to-indigo-100 ring-1 ring-gray-100">
                  {resolveImageUrl(c.image, { width: 300 }) ? (
                    <img
                      src={resolveImageUrl(c.image, { width: 300 })}
                      srcSet={cloudinarySrcSet(c.image, [300, 600])}
                      sizes="80px"
                      alt=""
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-2xl">🏆</div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent pointer-events-none" />
                </div>
              </div>
            </button>
            );
          })}
        </div>
      )}

      <CompetitionDetailDialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        competition={selected}
        userPoints={userPoints}
        onUpdate={handleUpdate}
      />
    </div>
  );
};

export { formatCompetitionCountdown as timeLeft };

export default Competitions;
