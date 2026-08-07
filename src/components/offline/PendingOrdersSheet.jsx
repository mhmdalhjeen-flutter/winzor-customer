import React, { useState } from 'react';
import { CloudOff, Loader2, Store, Trophy, Trash2, Upload } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import CheckoutBottomSheet from '../checkout/CheckoutBottomSheet';
import { useNetworkStatus, usePendingOrders } from '../../hooks/useOfflineSupport';
import {
  formatPendingOrderTime,
  getPendingOpSubtitle,
  getPendingOpTypeLabel,
  getPendingOrderStatusLabel,
  isCompetitionOp,
  PENDING_ORDER_STATUS,
} from '../../offline/pendingOrdersQueue';
import { refreshCachesAfterPendingSync } from '../../utils/pendingOpsRefresh';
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

function OpIcon({ entry }) {
  if (isCompetitionOp(entry)) {
    return <Trophy size={15} strokeWidth={2.25} />;
  }
  return <Store size={15} strokeWidth={2.25} />;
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
        toast('تم تنفيذ العملية بنجاح', 'success');
        // Best-effort only — upload already removed the item from the queue.
        await refreshCachesAfterPendingSync(qc, [result]);
        if (items.length <= 1) onClose?.();
      } else if (result.offline) {
        toast('لا يوجد اتصال بالإنترنت حالياً', 'error');
      } else if (result.rateLimited) {
        toast('تم تجاوز حد الطلبات. انتظر قليلاً ثم حاول مرة أخرى.', 'error');
      } else {
        toast(
          result.error || 'فشل تنفيذ العملية. يمكنك إعادة المحاولة يدوياً',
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
      toast('تم إلغاء العملية المحفوظة.', 'info');
      if (items.length <= 1) onClose?.();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <CheckoutBottomSheet
      open={open}
      title="طلبات بانتظار الإنترنت"
      onClose={onClose}
    >
      <div className="pending-orders-sheet" dir="rtl">
        {!items.length ? (
          <p className="pending-orders-sheet__empty">لا توجد عمليات بانتظار الإرسال</p>
        ) : (
          <ul className="pending-orders-sheet__list">
            {items.map((entry) => {
              const uploading = activeUploadId === entry.id
                || entry.status === PENDING_ORDER_STATUS.UPLOADING
                || busyId === entry.id;
              const confirming = confirmId === entry.id;

              return (
                <li key={entry.id} className="pending-orders-sheet__item">
                  <div className="pending-orders-sheet__item-head">
                    <div className="pending-orders-sheet__item-icon" aria-hidden>
                      <OpIcon entry={entry} />
                    </div>
                    <div className="pending-orders-sheet__item-meta">
                      <p className="pending-orders-sheet__item-title">
                        {getPendingOpTypeLabel(entry)}
                        <span className="pending-orders-sheet__item-id">{entry.id}</span>
                      </p>
                      <p className="pending-orders-sheet__item-store">
                        {getPendingOpSubtitle(entry)}
                      </p>
                      <p className="pending-orders-sheet__item-time">
                        {formatPendingOrderTime(entry.createdAt)}
                      </p>
                    </div>
                  </div>

                  <StatusPill entry={entry} online={online} />

                  {confirming ? (
                    <div className="pending-orders-sheet__confirm">
                      <p>هل تريد إلغاء هذه العملية المحفوظة؟</p>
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
                            جاري الإرسال...
                          </>
                        ) : (
                          <>
                            <Upload size={14} />
                            إرسال الآن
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
                        إلغاء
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
            بمجرد عودة الإنترنت سيتم تنفيذ العمليات تلقائياً.
          </p>
        )}
      </div>
    </CheckoutBottomSheet>
  );
}
