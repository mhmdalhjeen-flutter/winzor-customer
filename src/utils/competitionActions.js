import api from '../api/axios';
import { isBrowserOnline } from '../offline/networkStatus';
import { enqueuePendingCompetitionAction } from '../offline/pendingOrdersQueue';
import { queryKeys } from '../lib/queryClient';
import { commitPointsUpdate } from './pointsAnimation';

export const OFFLINE_COMPETITION_MSG = 'سيتم تنفيذ العملية تلقائياً عند عودة الإنترنت.';

function isNetworkError(err) {
  return !err?.response
    || err?.code === 'ERR_NETWORK'
    || err?.message === 'Network Error';
}

export async function invalidateCompetitionCaches(queryClient, competitionId) {
  if (!queryClient) return;
  const tasks = [
    queryClient.invalidateQueries({ queryKey: queryKeys.competitionsList }),
    queryClient.invalidateQueries({ queryKey: queryKeys.competitionsFeatured }),
    queryClient.invalidateQueries({ queryKey: queryKeys.competitions }),
    queryClient.invalidateQueries({ queryKey: queryKeys.me }),
    queryClient.invalidateQueries({ queryKey: queryKeys.userCenter }),
  ];
  if (competitionId) {
    tasks.push(queryClient.invalidateQueries({
      queryKey: queryKeys.competition(String(competitionId)),
    }));
  }
  await Promise.allSettled(tasks);
}

/**
 * Join a competition or increase chances.
 * When offline (or network fails), queues the action for later sync.
 */
export async function submitCompetitionJoin({
  competitionId,
  entries,
  competitionTitle,
  isChanceIncrease = false,
  pointsCost,
  queryClient,
  updateUser,
  skipCacheRefresh = false,
}) {
  const payload = {
    competitionId: String(competitionId),
    competitionTitle: competitionTitle || null,
    entries: Math.max(1, Number(entries) || 1),
    pointsCost: pointsCost ?? null,
    isChanceIncrease: Boolean(isChanceIncrease),
  };

  if (!isBrowserOnline()) {
    await enqueuePendingCompetitionAction(payload);
    return { queuedOffline: true, data: null };
  }

  try {
    const { data } = await api.post(`/competitions/${payload.competitionId}/join`, {
      entries: payload.entries,
    });
    if (data?.userPoints != null && updateUser) {
      commitPointsUpdate(updateUser, data.userPoints, { queryClient });
    }
    if (!skipCacheRefresh) {
      await invalidateCompetitionCaches(queryClient, payload.competitionId);
    }
    return { queuedOffline: false, data };
  } catch (err) {
    if (isNetworkError(err)) {
      await enqueuePendingCompetitionAction(payload);
      return { queuedOffline: true, data: null };
    }
    throw err;
  }
}
