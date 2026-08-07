import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { startPendingOrdersAutoSync } from '../../offline/pendingOrdersSync';
import { refreshCachesAfterPendingSync } from '../../utils/pendingOpsRefresh';
import { useToast } from '../../shared/Toast';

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
    startPendingOrdersAutoSync({
      onFlushResult: async (result) => {
        if (!result || result.busy || result.blocked) return;

        if (result.rateLimited) {
          toastRef.current(
            'تم إيقاف الإرسال التلقائي بسبب كثرة الطلبات. يمكنك المحاولة يدوياً لاحقاً.',
            'error',
          );
          return;
        }

        if (result.sent > 0) {
          // Success first — never gate on cart/competition refresh.
          toastRef.current(
            result.sent === 1
              ? 'تم تنفيذ العملية المحفوظة بنجاح'
              : `تم تنفيذ ${result.sent} عمليات محفوظة بنجاح`,
            'success',
          );

          // Best-effort refresh only. Failures must not re-queue or mark upload failed.
          await refreshCachesAfterPendingSync(
            qcRef.current,
            result.results || [],
          );
        }

        if (result.failed > 0 && result.sent === 0 && !result.offline) {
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
