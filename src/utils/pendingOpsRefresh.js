import { queryKeys } from '../lib/queryClient';
import {
  isCompetitionOp,
  isStoreOrderOp,
} from '../offline/pendingOrdersQueue';
import { patchMeQueryCache } from './pointsAnimation';

/**
 * Best-effort cache refresh after a successful pending-op upload.
 * Failures here must never undo a successful upload or re-queue the item.
 */
export async function refreshCachesAfterPendingSync(queryClient, results = []) {
  if (!queryClient) return;

  const ok = (Array.isArray(results) ? results : []).filter((r) => r?.ok);
  if (!ok.length) return;

  try {
    let needsCart = false;
    let needsCompetition = false;
    const competitionIds = new Set();

    for (const result of ok) {
      const entry = result.entry;
      if (isStoreOrderOp(entry)) needsCart = true;
      if (isCompetitionOp(entry)) {
        needsCompetition = true;
        if (entry?.competitionId) competitionIds.add(String(entry.competitionId));
      }
      if (result.data?.userPoints != null) {
        patchMeQueryCache(queryClient, { points: result.data.userPoints });
      }
    }

    const tasks = [];

    if (needsCart) {
      tasks.push(
        queryClient.invalidateQueries({ queryKey: queryKeys.cart }),
        queryClient.invalidateQueries({ queryKey: queryKeys.myOrders }),
      );
    }

    if (needsCompetition) {
      tasks.push(
        queryClient.invalidateQueries({ queryKey: queryKeys.competitions }),
        queryClient.invalidateQueries({ queryKey: queryKeys.competitionsList }),
        queryClient.invalidateQueries({ queryKey: queryKeys.competitionsFeatured }),
        queryClient.invalidateQueries({ queryKey: queryKeys.me }),
        queryClient.invalidateQueries({ queryKey: queryKeys.userCenter }),
      );
      for (const id of competitionIds) {
        tasks.push(
          queryClient.invalidateQueries({ queryKey: queryKeys.competition(id) }),
        );
      }
    }

    await Promise.allSettled(tasks);
  } catch {
    // Intentionally ignored — upload already succeeded.
  }
}
