import React, { useState } from 'react';
import { ChevronLeft, CloudOff, Loader2 } from 'lucide-react';
import { useNetworkStatus, usePendingOrders } from '../../hooks/useOfflineSupport';
import PendingOrdersSheet from './PendingOrdersSheet';

/**
 * Interactive card for queued offline operations (orders + competitions).
 * Tap to open the queue management sheet.
 */
export default function PendingRequestsCard() {
  const online = useNetworkStatus();
  const { count, syncing } = usePendingOrders();
  const [sheetOpen, setSheetOpen] = useState(false);

  if (count < 1) return null;

  const title = online
    ? (syncing ? 'جاري إرسال العمليات المحفوظة...' : 'طلبات بانتظار الإنترنت')
    : 'طلبات بانتظار الإنترنت';

  const meta = count === 1 ? 'عملية واحدة محفوظة' : `${count} عمليات محفوظة`;

  return (
    <>
      <button
        type="button"
        className="pending-requests-card pending-requests-card--interactive"
        onClick={() => setSheetOpen(true)}
        aria-label={`${title}. ${meta}. اضغط لإدارة العمليات`}
        dir="rtl"
      >
        <div className="pending-requests-card__icon" aria-hidden>
          <CloudOff size={16} strokeWidth={2.25} />
        </div>
        <div className="pending-requests-card__body">
          <p className="pending-requests-card__title">{title}</p>
          <p className="pending-requests-card__meta">{meta}</p>
        </div>
        <span className="pending-requests-card__wait" aria-hidden>
          {syncing ? (
            <Loader2
              size={16}
              className="pending-requests-card__spinner is-spinning"
              strokeWidth={2.4}
            />
          ) : (
            <ChevronLeft size={16} strokeWidth={2.4} />
          )}
        </span>
      </button>

      <PendingOrdersSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
      />
    </>
  );
}
