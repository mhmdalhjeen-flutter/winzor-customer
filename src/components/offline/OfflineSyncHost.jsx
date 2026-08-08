import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { startPendingOrdersAutoSync } from '../../offline/pendingOrdersSync';
import { refreshCachesAfterPendingSync } from '../../utils/pendingOpsRefresh';
import {
  getPendingOpErrorMessage,
  isPromoCodeOp,
  pruneUnusedOfflineUploads,
} from '../../offline/pendingOrdersQueue';
import { pruneOrderSnapshots } from '../../offline/offlineOrders';
import { useToast } from '../../shared/Toast';

/**
 * A code verified after the fact still deserves the answer the customer would
 * have seen live: the points it earned, or why it was refused.
 */
function reportPromoCodeResults(results, toast) {
  for (const result of results) {
    if (!isPromoCodeOp(result?.entry)) continue;

    if (result.ok) {
      const points = result.data?.rewards?.points || 0;
      toast(
        points > 0
          ? `تم تفعيل الكود ${result.entry.code} — +${points} نقطة`
          : `تم تفعيل الكود ${result.entry.code}`,
        'success',
      );
      continue;
    }

    // Only a fresh, final answer from the server is worth reporting. Skipped
    // entries were already reported, and retryable ones stay quiet.
    if (result.offline || result.skipped || !result.noAutoRetry) continue;
    toast(
      getPendingOpErrorMessage(result.entry) || 'الكود غير صالح أو منتهي الصلاحية',
      'error',
    );
  }
}

/**
 * Boots the durable offline auto-sync and surfaces toast feedback.
 * Upload success is independent of post-sync cache refreshes (cart, competitions, etc.).
 */
export default function OfflineSyncHost() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const toastRef = useRef(toast);
  const qcRef = useRef(qc);

  useEffect(() => {
    toastRef.current = toast;
    qcRef.current = qc;
  }, [toast, qc]);

  useEffect(() => {
    pruneUnusedOfflineUploads().catch(() => {});
    pruneOrderSnapshots().catch(() => {});

    startPendingOrdersAutoSync({
      onFlushResult: async (result) => {
        if (!result || result.busy || result.blocked) return;

        reportPromoCodeResults(result.results || [], toastRef.current);

        if (result.rateLimited) {
          toastRef.current(
            'تم إيقاف الإرسال التلقائي بسبب كثرة الطلبات. يمكنك المحاولة يدوياً لاحقاً.',
            'error',
          );
          return;
        }

        if (result.sent > 0) {
          // Codes announce their own outcome above, so they are not counted
          // again in the generic message.
          const others = (result.results || [])
            .filter((r) => r.ok && !isPromoCodeOp(r.entry)).length;

          // Success first — never gate on cart/competition refresh.
          if (others > 0) {
            toastRef.current(
              others === 1
                ? 'تم تنفيذ العملية المحفوظة بنجاح'
                : `تم تنفيذ ${others} عمليات محفوظة بنجاح`,
              'success',
            );
          }

          // Best-effort refresh only. Failures must not re-queue or mark upload failed.
          await refreshCachesAfterPendingSync(
            qcRef.current,
            result.results || [],
          );
        }

        const otherFailures = (result.results || [])
          .filter((r) => !r.ok && !r.skipped && !isPromoCodeOp(r.entry)).length;

        if (otherFailures > 0 && result.sent === 0 && !result.offline) {
          toastRef.current(
            'تعذّر تنفيذ بعض العمليات المحفوظة. يمكنك المحاولة من بطاقة الانتظار.',
            'error',
          );
        }
      },
    });
  }, []);

  return null;
}
