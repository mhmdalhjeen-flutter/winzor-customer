import { queryKeys } from '../lib/queryClient';
import {
  isCartLineOp,
  isCompetitionOp,
  isDeliveryTripOp,
  isOrderModificationOp,
  isPromoCodeOp,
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
    let needsOrders = false;
    let needsCompetition = false;
    let needsProfile = false;
    const competitionIds = new Set();
    const modifiedOrderIds = new Set();

    for (const result of ok) {
      const entry = result.entry;
      if (isStoreOrderOp(entry)) {
        needsCart = true;
        needsOrders = true;
      }
      if (isCartLineOp(entry)) needsCart = true;
      if (isDeliveryTripOp(entry)) needsOrders = true;
      if (isOrderModificationOp(entry)) {
        needsOrders = true;
        if (entry?.orderId) modifiedOrderIds.add(String(entry.orderId));
      }
      // A redeemed code changes points, energy and store membership.
      if (isPromoCodeOp(entry)) needsProfile = true;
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
      tasks.push(queryClient.invalidateQueries({ queryKey: queryKeys.cart }));
    }

    if (needsOrders) {
      tasks.push(queryClient.invalidateQueries({ queryKey: queryKeys.myOrders }));
    }

    for (const orderId of modifiedOrderIds) {
      tasks.push(
        queryClient.invalidateQueries({ queryKey: queryKeys.orderDetail(orderId) }),
      );
    }

    if (needsProfile) {
      tasks.push(
        queryClient.invalidateQueries({ queryKey: queryKeys.me }),
        queryClient.invalidateQueries({ queryKey: queryKeys.userCenter }),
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
