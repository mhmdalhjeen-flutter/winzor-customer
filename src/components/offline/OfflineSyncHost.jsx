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
        if (!result || result.skipped) return;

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

        if (result.failed > 0) {
          toastRef.current(
            result.sent > 0
              ? 'رُفعت بعض الطلبات، وسيُعاد محاولة الباقي تلقائياً'
              : 'تعذّر رفع الطلبات المحفوظة. سنعيد المحاولة تلقائياً',
            result.sent > 0 ? 'info' : 'error',
          );
        }
      },
    });
  }, []);

  return null;
}
