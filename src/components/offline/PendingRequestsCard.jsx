import React from 'react';
import { Loader2, CloudOff } from 'lucide-react';
import { usePendingOrders } from '../../hooks/useOfflineSupport';

/**
 * Lightweight card shown only while offline order requests are waiting.
 */
export default function PendingRequestsCard() {
  const { count, syncing } = usePendingOrders();

  if (count < 1) return null;

  return (
    <div className="pending-requests-card" role="status" aria-live="polite" dir="rtl">
      <div className="pending-requests-card__icon" aria-hidden>
        <CloudOff size={16} strokeWidth={2.25} />
      </div>
      <div className="pending-requests-card__body">
        <p className="pending-requests-card__title">طلبات بانتظار الاتصال</p>
        <p className="pending-requests-card__meta">
          {count === 1 ? 'طلب واحد محفوظ' : `${count} طلبات محفوظة`}
        </p>
      </div>
      <span className="pending-requests-card__wait" aria-label="بانتظار الاتصال">
        <Loader2
          size={16}
          className={`pending-requests-card__spinner${syncing ? ' is-spinning' : ''}`}
          strokeWidth={2.4}
        />
      </span>
    </div>
  );
}
