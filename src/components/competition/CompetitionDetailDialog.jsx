import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Trophy, Users, Clock, Coins, CheckCircle2,
  Minus, Plus, Loader2, CalendarDays,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { useAuthGate } from '../../context/AuthGateContext';
import { AUTH_GATE_MESSAGES } from '../../utils/authGateMessages';
import { useVerificationGate } from '../../context/VerificationGateContext';
import {
  OFFLINE_COMPETITION_MSG,
  submitCompetitionJoin,
} from '../../utils/competitionActions';
import { resolveImageUrl, cloudinarySrcSet } from '../../utils/mediaUrl';
import { useToast } from '../../shared/Toast';
import { useSecondTick } from '../../hooks/useSecondTick';
import CompetitionCountdownLabel, { formatCompetitionCountdown } from '../CompetitionCountdownLabel';

function formatDrawDate(endDate) {
  if (!endDate) return '—';
  try {
    return new Date(endDate).toLocaleDateString('ar-SA', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return '—';
  }
}

function formatDrawTime(endDate) {
  if (!endDate) return '—';
  try {
    return new Date(endDate).toLocaleTimeString('ar-SA', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export default function CompetitionDetailDialog({
  competition: initialCompetition,
  userPoints: initialUserPoints = 0,
  open,
  onClose,
  onUpdate,
}) {
  const { updateUser } = useAuth();
  const { toast } = useToast();
  const { runWithAuth } = useAuthGate();
  const { runWithVerification, handleApiVerificationError } = useVerificationGate();
  const qc = useQueryClient();

  const [competition, setCompetition] = useState(initialCompetition);
  const [userPoints, setUserPoints] = useState(initialUserPoints);
  const [entries, setEntries] = useState(1);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [success, setSuccess] = useState(false);

  React.useEffect(() => {
    if (initialCompetition) setCompetition(initialCompetition);
  }, [initialCompetition]);

  React.useEffect(() => {
    setUserPoints(initialUserPoints);
  }, [initialUserPoints]);

  React.useEffect(() => {
    if (!open) {
      setEntries(1);
      setJoinError('');
      setSuccess(false);
    }
  }, [open]);

  const showCountdown = Boolean(competition?.endDate) && !competition?.hasEnded;
  useSecondTick(open && showCountdown);

  if (!open || !competition) return null;

  const joined = competition.joined || competition.hasJoined;
  const ended = competition.hasEnded || (competition.endDate && new Date(competition.endDate) <= Date.now());
  const eligible = userPoints >= (competition.minPoints || 0);
  const maxEntries = Math.max(0, Math.floor(userPoints / (competition.pointsPerEntry || 1)));
  const cost = entries * (competition.pointsPerEntry || 1);
  const myEntries = competition.myEntries || 0;
  const totalParticipations = competition.totalEntries ?? 0;
  const missingPoints = Math.max(0, (competition.minPoints || 0) - userPoints);
  const missingForCost = Math.max(0, cost - userPoints);
  const heroImageSrc = resolveImageUrl(competition.image || competition.prizeImage, { width: 800 });

  const handleJoin = async () => {
    const minRequired = competition.minPoints || 0;
    const joinCost = entries * (competition.pointsPerEntry || 1);
    if (userPoints < minRequired || joinCost > userPoints) {
      setJoinError('لا تملك نقاطًا كافية للمشاركة');
      return;
    }
    const prevCompetition = competition;
    const prevPoints = userPoints;
    const wasJoined = competition.joined || competition.hasJoined;

    setJoining(true);
    setJoinError('');

    setUserPoints((p) => p - joinCost);
    setCompetition((c) => ({
      ...c,
      joined: true,
      hasJoined: true,
      totalEntries: (c.totalEntries ?? 0) + entries,
      participantsCount: wasJoined ? c.participantsCount : (c.participantsCount || 0) + 1,
      myEntries: (c.myEntries || 0) + entries,
    }));
    updateUser({ points: Math.max(0, prevPoints - joinCost) });

    try {
      const result = await submitCompetitionJoin({
        competitionId: competition._id,
        entries,
        competitionTitle: competition.title || competition.prizeName || null,
        isChanceIncrease: wasJoined,
        pointsCost: joinCost,
        queryClient: qc,
        updateUser,
      });

      if (result.queuedOffline) {
        toast(OFFLINE_COMPETITION_MSG, 'info');
        setSuccess(true);
        return;
      }

      const data = result.data || {};
      if (data.competition) setCompetition(data.competition);
      if (data.userPoints != null) setUserPoints(data.userPoints);
      onUpdate?.(data.competition, data.userPoints);
      setSuccess(true);
    } catch (err) {
      setCompetition(prevCompetition);
      setUserPoints(prevPoints);
      updateUser({ points: prevPoints });
      if (handleApiVerificationError(err, handleJoin)) return;
      setJoinError(err.response?.data?.message || 'تعذّر إتمام المشاركة');
    } finally {
      setJoining(false);
    }
  };

  const onJoinClick = () => runWithAuth(
    () => runWithVerification(handleJoin),
    AUTH_GATE_MESSAGES.pointsDraw,
  );

  const joinButtonLabel = joined ? 'زيادة الفرصة' : 'دخول السحب';

  const dialog = (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="competition-detail-dialog fixed inset-0 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
          style={{ zIndex: 10000 }}
          onClick={() => !joining && onClose()}
        >
          <motion.div
            initial={{ y: 48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 32, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="competition-detail-dialog__panel bg-white w-full max-w-lg rounded-t-[1.75rem] sm:rounded-[1.75rem] overflow-hidden shadow-2xl flex flex-col"
            dir="rtl"
          >
            <div className="relative aspect-[16/9] bg-gradient-to-br from-purple-700 to-indigo-900">
              {heroImageSrc ? (
                <img
                  src={heroImageSrc}
                  srcSet={cloudinarySrcSet(competition.image || competition.prizeImage, [480, 800])}
                  sizes="(max-width: 640px) 100vw, 512px"
                  alt={competition.title}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-5xl opacity-50">🏆</div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
              <button
                type="button"
                onClick={onClose}
                className="absolute top-3 left-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-sm"
                aria-label="إغلاق"
              >
                <X size={18} />
              </button>
              {joined && (
                <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-[10px] font-black text-white">
                  <CheckCircle2 size={12} /> مشارك
                </span>
              )}
            </div>

            <div className="competition-detail-dialog__body p-4 sm:p-5 space-y-4">
              <div>
                <h2 className="text-lg font-black text-gray-900 leading-snug">{competition.title}</h2>
                {competition.description && (
                  <p className="mt-2 text-sm font-bold text-gray-500 leading-relaxed">{competition.description}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-gray-100 bg-gray-50/80 px-3 py-2.5">
                  <p className="text-[10px] font-black text-gray-400 flex items-center gap-1">
                    <CalendarDays size={11} /> تاريخ السحب
                  </p>
                  <p className="mt-0.5 text-xs font-black text-gray-800">{formatDrawDate(competition.endDate)}</p>
                </div>
                <div className="rounded-xl border border-gray-100 bg-gray-50/80 px-3 py-2.5">
                  <p className="text-[10px] font-black text-gray-400 flex items-center gap-1">
                    <Clock size={11} /> وقت السحب
                  </p>
                  <p className="mt-0.5 text-xs font-black text-gray-800">{formatDrawTime(competition.endDate)}</p>
                </div>
                <div className="rounded-xl border border-amber-100 bg-amber-50/80 px-3 py-2.5">
                  <p className="text-[10px] font-black text-amber-600/80">الوقت المتبقي</p>
                  <CompetitionCountdownLabel
                    time={formatCompetitionCountdown(competition.endDate)}
                    inline
                    className="mt-0.5"
                  />
                </div>
                <div className="rounded-xl border border-gray-100 bg-gray-50/80 px-3 py-2.5">
                  <p className="text-[10px] font-black text-gray-400 flex items-center gap-1">
                    <Users size={11} /> عدد المشاركات
                  </p>
                  <p className="mt-0.5 text-xs font-black text-gray-800">
                    {joined ? `${myEntries} فرصة لك · ` : ''}
                    {totalParticipations} إجمالي
                  </p>
                </div>
              </div>

              {success ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center space-y-2">
                  <CheckCircle2 size={28} className="mx-auto text-emerald-600" />
                  <p className="text-sm font-black text-emerald-800">تمت المشاركة بنجاح!</p>
                  <p className="text-xs font-bold text-emerald-600">حظاً موفقاً في السحب</p>
                  <button
                    type="button"
                    onClick={() => { setSuccess(false); setEntries(1); }}
                    className="text-xs font-black text-emerald-700 underline"
                  >
                    إضافة فرص أخرى
                  </button>
                </div>
              ) : ended ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center text-sm font-black text-amber-800">
                  انتهت هذه المسابقة
                </div>
              ) : (
                <div className="space-y-3 border-t border-gray-100 pt-4">
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span className="text-gray-500">رصيدك</span>
                    <span className="text-emerald-700 flex items-center gap-1">
                      <Coins size={14} /> {userPoints} نقطة
                    </span>
                  </div>

                  {!eligible && (
                    <p className="text-xs font-bold text-amber-600">
                      تحتاج {missingPoints} نقطة إضافية للمشاركة
                    </p>
                  )}

                  {eligible && cost > userPoints && (
                    <p className="text-xs font-bold text-amber-600">
                      تحتاج {missingForCost} نقطة إضافية لعدد الفرص المحدد
                    </p>
                  )}

                  {eligible && (
                    <>
                      <div className="flex items-center justify-between bg-gray-50 rounded-xl p-3">
                        <span className="text-sm font-black text-gray-700">
                          {joined ? 'فرص إضافية' : 'عدد الفرص'}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEntries((n) => Math.max(1, n - 1))}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white border border-gray-200"
                          >
                            <Minus size={14} />
                          </button>
                          <span className="font-black w-6 text-center">{entries}</span>
                          <button
                            type="button"
                            onClick={() => setEntries((n) => Math.min(maxEntries || 1, n + 1))}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white border border-gray-200"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] font-bold text-gray-400">
                        التكلفة: {cost} نقطة ({competition.pointsPerEntry} / فرصة)
                      </p>
                    </>
                  )}

                  {joinError && (
                    <p className="text-xs font-bold text-red-500">{joinError}</p>
                  )}
                </div>
              )}
            </div>

            {!success && !ended && (
              <div className="competition-detail-dialog__footer">
                <button
                  type="button"
                  disabled={!eligible || joining || cost > userPoints}
                  onClick={onJoinClick}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-purple-600 to-indigo-600 py-3.5 text-sm font-black text-white shadow-lg shadow-purple-500/20 disabled:opacity-50"
                >
                  {joining ? (
                    <Loader2 className="animate-spin" size={18} />
                  ) : (
                    <Trophy size={18} />
                  )}
                  {joinButtonLabel}
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(dialog, document.body);
}
