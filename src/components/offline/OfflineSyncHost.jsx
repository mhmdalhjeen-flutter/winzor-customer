import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { startPendingOrdersAutoSync } from '../../offline/pendingOrdersSync';
import { queryKeys } from '../../lib/queryClient';
import { useToast } from '../../shared/Toast';

/**
 * Boots the durable offline order auto-sync and surfaces toast feedback.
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
            'تم إيقاف الرفع التلقائي بسبب كثرة الطلبات. يمكنك المحاولة يدوياً لاحقاً.',
            'error',
          );
          return;
        }

        if (result.sent > 0) {
          await qcRef.current.invalidateQueries({ queryKey: queryKeys.cart });
          await qcRef.current.invalidateQueries({ queryKey: queryKeys.myOrders });
          toastRef.current(
            result.sent === 1
              ? 'تم رفع الطلب المحفوظ بنجاح'
              : `تم رفع ${result.sent} طلبات محفوظة بنجاح`,
            'success',
          );
        }

        if (result.failed > 0 && result.sent === 0 && !result.offline) {
          toastRef.current(
            'تعذّر رفع بعض الطلبات المحفوظة. يمكنك المحاولة من بطاقة الانتظار.',
            'error',
          );
        }
      },
    });
  }, []);

  return null;
}
