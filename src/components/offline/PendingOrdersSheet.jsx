import React, { useState } from 'react';
import { CloudOff, Loader2, Store, Trash2, Upload } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import CheckoutBottomSheet from '../checkout/CheckoutBottomSheet';
import { useNetworkStatus, usePendingOrders } from '../../hooks/useOfflineSupport';
import {
  formatPendingOrderTime,
  getPendingOrderStatusLabel,
  getPendingOrderStoreLabel,
  PENDING_ORDER_STATUS,
} from '../../offline/pendingOrdersQueue';
import { queryKeys } from '../../lib/queryClient';
import { useToast } from '../../shared/Toast';

function StatusPill({ entry, online }) {
  const status = entry?.status || PENDING_ORDER_STATUS.WAITING;
  const label = getPendingOrderStatusLabel(entry, { online });
  const tone = status === PENDING_ORDER_STATUS.UPLOADING
    ? 'uploading'
    : status === PENDING_ORDER_STATUS.FAILED
      ? 'failed'
      : 'waiting';

  return (
    <span className={`pending-orders-sheet__status pending-orders-sheet__status--${tone}`}>
      {status === PENDING_ORDER_STATUS.UPLOADING && (
        <Loader2 size={12} className="pending-orders-sheet__status-spin" />
      )}
      {label}
    </span>
  );
}

export default function PendingOrdersSheet({ open, onClose }) {
  const online = useNetworkStatus();
  const {
    items,
    syncing,
    activeUploadId,
    uploadOne,
    cancelOne,
  } = usePendingOrders();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [confirmId, setConfirmId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const handleUpload = async (id) => {
    if (!online) {
      toast('لا يوجد اتصال بالإنترنت حالياً', 'error');
      return;
    }
    setBusyId(id);
    try {
      const result = await uploadOne(id);
      if (result.ok) {
        await qc.invalidateQueries({ queryKey: queryKeys.cart });
        await qc.invalidateQueries({ queryKey: queryKeys.myOrders });
        toast('تم رفع الطلب بنجاح', 'success');
        if (items.length <= 1) onClose?.();
      } else if (result.offline) {
        toast('لا يوجد اتصال بالإنترنت حالياً', 'error');
      } else if (result.rateLimited) {
        toast('تم تجاوز حد الطلبات. انتظر قليلاً ثم حاول مرة أخرى.', 'error');
      } else {
        toast(
          result.error || 'فشل رفع الطلب. يمكنك إعادة المحاولة يدوياً',
          'error',
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (id) => {
    setBusyId(id);
    try {
      await cancelOne(id);
      setConfirmId(null);
      toast('تم إلغاء الطلب المحفوظ. السلة ما زالت تحتوي على العناصر إن وُجدت.', 'info');
      if (items.length <= 1) onClose?.();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <CheckoutBottomSheet
      open={open}
      title="الطلبات بانتظار عودة الإنترنت"
      onClose={onClose}
    >
      <div className="pending-orders-sheet" dir="rtl">
        {!items.length ? (
          <p className="pending-orders-sheet__empty">لا توجد طلبات بانتظار الرفع</p>
        ) : (
          <ul className="pending-orders-sheet__list">
            {items.map((entry, index) => {
              const uploading = activeUploadId === entry.id
                || entry.status === PENDING_ORDER_STATUS.UPLOADING
                || busyId === entry.id;
              const confirming = confirmId === entry.id;

              return (
                <li key={entry.id} className="pending-orders-sheet__item">
                  <div className="pending-orders-sheet__item-head">
                    <div className="pending-orders-sheet__item-icon" aria-hidden>
                      <Store size={15} strokeWidth={2.25} />
                    </div>
                    <div className="pending-orders-sheet__item-meta">
                      <p className="pending-orders-sheet__item-title">
                        طلب #{index + 1}
                        <span className="pending-orders-sheet__item-id">{entry.id}</span>
                      </p>
                      <p className="pending-orders-sheet__item-store">
                        {getPendingOrderStoreLabel(entry)}
                      </p>
                      <p className="pending-orders-sheet__item-time">
                        {formatPendingOrderTime(entry.createdAt)}
                      </p>
                    </div>
                  </div>

                  <StatusPill entry={entry} online={online} />

                  {confirming ? (
                    <div className="pending-orders-sheet__confirm">
                      <p>هل تريد إلغاء هذا الطلب المحفوظ؟</p>
                      <div className="pending-orders-sheet__actions">
                        <button
                          type="button"
                          className="pending-orders-sheet__btn pending-orders-sheet__btn--danger"
                          disabled={Boolean(busyId)}
                          onClick={() => handleCancel(entry.id)}
                        >
                          تأكيد الإلغاء
                        </button>
                        <button
                          type="button"
                          className="pending-orders-sheet__btn pending-orders-sheet__btn--ghost"
                          disabled={Boolean(busyId)}
                          onClick={() => setConfirmId(null)}
                        >
                          تراجع
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pending-orders-sheet__actions">
                      <button
                        type="button"
                        className="pending-orders-sheet__btn pending-orders-sheet__btn--primary"
                        disabled={!online || uploading || (syncing && activeUploadId === entry.id)}
                        onClick={() => handleUpload(entry.id)}
                      >
                        {uploading ? (
                          <>
                            <Loader2 size={14} className="pending-orders-sheet__status-spin" />
                            جاري الرفع...
                          </>
                        ) : (
                          <>
                            <Upload size={14} />
                            رفع الآن
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        className="pending-orders-sheet__btn pending-orders-sheet__btn--ghost"
                        disabled={uploading}
                        onClick={() => setConfirmId(entry.id)}
                      >
                        <Trash2 size={14} />
                        إلغاء الطلب
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {!online && items.length > 0 && (
          <p className="pending-orders-sheet__hint">
            <CloudOff size={14} />
            بمجرد عودة الإنترنت سيتم رفع الطلبات تلقائياً.
          </p>
        )}
      </div>
    </CheckoutBottomSheet>
  );
}
