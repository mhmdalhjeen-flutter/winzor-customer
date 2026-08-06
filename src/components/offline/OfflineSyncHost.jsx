import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNetworkStatus, usePendingOrders } from '../../hooks/useOfflineSupport';
import { queryKeys } from '../../lib/queryClient';
import { useToast } from '../../shared/Toast';

/**
 * Automatically flushes the offline order queue when connectivity returns.
 * Does not replace BackgroundRefreshHost — complements it for write-side sync.
 */
export default function OfflineSyncHost() {
  const online = useNetworkStatus();
  const { count, syncNow } = usePendingOrders();
  const qc = useQueryClient();
  const { toast } = useToast();
  const wasOnlineRef = useRef(online);
  const flushingRef = useRef(false);

  useEffect(() => {
    const cameOnline = !wasOnlineRef.current && online;
    wasOnlineRef.current = online;

    if (!cameOnline || count < 1 || flushingRef.current) return undefined;

    let cancelled = false;
    const run = async () => {
      flushingRef.current = true;
      try {
        // Short delay so the reconnect banner can show first.
        await new Promise((r) => window.setTimeout(r, 400));
        if (cancelled) return;
        const result = await syncNow();
        if (cancelled) return;

        if (result.sent > 0) {
          await qc.invalidateQueries({ queryKey: queryKeys.cart });
          await qc.invalidateQueries({ queryKey: queryKeys.myOrders });
          toast(
            result.sent === 1
              ? 'تم إرسال طلبك المحفوظ بنجاح'
              : `تم إرسال ${result.sent} طلبات محفوظة بنجاح`,
            'success',
          );
        }
        if (result.failed > 0 && result.sent === 0) {
          toast('تعذّر إرسال بعض الطلبات المحفوظة. سنعيد المحاولة لاحقاً.', 'error');
        }
      } catch {
        /* keep queue; next reconnect retries */
      } finally {
        flushingRef.current = false;
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [online, count, syncNow, qc, toast]);

  return null;
}
