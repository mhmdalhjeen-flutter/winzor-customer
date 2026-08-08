import React, { useState } from 'react';
import {
  CloudOff, Loader2, Store, Trophy, Trash2, Upload, ShoppingCart, Truck,
  PackageSearch, Ticket,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import CheckoutBottomSheet from '../checkout/CheckoutBottomSheet';
import { useNetworkStatus, usePendingOrders } from '../../hooks/useOfflineSupport';
import {
  canCancelPendingOp,
  formatPendingOrderTime,
  getModificationActionLabel,
  getPendingOpCancelBlockReason,
  getPendingOpChain,
  getPendingOpErrorMessage,
  getPendingOpSubtitle,
  getPendingOpTypeLabel,
  getPendingOrderStatusLabel,
  isCartLineOp,
  isCompetitionOp,
  isDeliveryTripOp,
  isOrderModificationOp,
  isPromoCodeOp,
  isStoreOrderOp,
  PENDING_ORDER_STATUS,
} from '../../offline/pendingOrdersQueue';
import { refreshCachesAfterPendingSync } from '../../utils/pendingOpsRefresh';
import { getPaymentMethodLabel, getDeliveryMethodLabel } from '../../utils/checkoutConstants';
import { formatPrice } from '../../utils/currency';
import { useToast } from '../../shared/Toast';

function StatusPill({ entry, online, blocked }) {
  const status = entry?.status || PENDING_ORDER_STATUS.WAITING;
  const label = getPendingOrderStatusLabel(entry, { online, blocked });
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
  if (isCompetitionOp(entry)) return <Trophy size={15} strokeWidth={2.25} />;
  if (isCartLineOp(entry)) return <ShoppingCart size={15} strokeWidth={2.25} />;
  if (isDeliveryTripOp(entry)) return <Truck size={15} strokeWidth={2.25} />;
  if (isOrderModificationOp(entry)) return <PackageSearch size={15} strokeWidth={2.25} />;
  if (isPromoCodeOp(entry)) return <Ticket size={15} strokeWidth={2.25} />;
  return <Store size={15} strokeWidth={2.25} />;
}

/** What the customer actually saved: items, totals and the chosen options. */
function OrderDetails({ entry }) {
  if (isStoreOrderOp(entry)) {
    const containers = entry.containers || [];
    const draft = entry.draft || {};

    return (
      <div className="pending-orders-sheet__details">
        {containers.map((container) => (
          <div key={container.storeId} className="pending-orders-sheet__store">
            {containers.length > 1 && (
              <p className="pending-orders-sheet__store-name">{container.storeName || 'متجر'}</p>
            )}
            <ul className="pending-orders-sheet__lines">
              {(container.items || []).map((item, index) => (
                <li key={`${item.itemId}-${index}`}>
                  <span>{item.name || 'عنصر'}</span>
                  <span>
                    ×
                    {item.qty}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <dl className="pending-orders-sheet__facts">
          <div>
            <dt>الإجمالي</dt>
            <dd>{formatPrice(entry.grandTotal || 0, 'ILS')}</dd>
          </div>
          {draft.deliveryMethod && (
            <div>
              <dt>الاستلام</dt>
              <dd>{getDeliveryMethodLabel(draft.deliveryMethod)}</dd>
            </div>
          )}
          {draft.paymentMethod && (
            <div>
              <dt>الدفع</dt>
              <dd>{getPaymentMethodLabel(draft.paymentMethod)}</dd>
            </div>
          )}
        </dl>
      </div>
    );
  }

  if (isDeliveryTripOp(entry)) {
    return (
      <dl className="pending-orders-sheet__facts">
        <div>
          <dt>رسوم التوصيل</dt>
          <dd>{formatPrice(entry.deliveryFee || 0, 'ILS')}</dd>
        </div>
        {entry.paymentMethod && (
          <div>
            <dt>الدفع</dt>
            <dd>{getPaymentMethodLabel(entry.paymentMethod)}</dd>
          </div>
        )}
        {entry.deliveryAddress && (
          <div>
            <dt>العنوان</dt>
            <dd>{entry.deliveryAddress}</dd>
          </div>
        )}
        {entry.contactNumber && (
          <div>
            <dt>رقم التواصل</dt>
            <dd>{entry.contactNumber}</dd>
          </div>
        )}
        {entry.paymentNotes && (
          <div>
            <dt>ملاحظة</dt>
            <dd>{entry.paymentNotes}</dd>
          </div>
        )}
        {(entry.paymentProof || entry.transferInformation?.referenceNumber) && (
          <div>
            <dt>إثبات الدفع</dt>
            <dd>محفوظ بانتظار مراجعة الشركة</dd>
          </div>
        )}
      </dl>
    );
  }

  if (isOrderModificationOp(entry)) {
    const summary = entry.summary || {};
    const payment = entry.payload?.transferInformation || {};

    return (
      <dl className="pending-orders-sheet__facts">
        <div>
          <dt>الإجراء</dt>
          <dd>{getModificationActionLabel(entry.action)}</dd>
        </div>
        {summary.deliveryMethod && (
          <div>
            <dt>طريقة التوصيل</dt>
            <dd>{getDeliveryMethodLabel(summary.deliveryMethod)}</dd>
          </div>
        )}
        {summary.itemCount > 0 && (
          <div>
            <dt>البدائل المختارة</dt>
            <dd>{summary.itemCount}</dd>
          </div>
        )}
        {summary.replacementTotal != null && (
          <div>
            <dt>قيمة البدائل</dt>
            <dd>{formatPrice(summary.replacementTotal, 'ILS')}</dd>
          </div>
        )}
        {summary.newOrderTotal != null && (
          <div>
            <dt>إجمالي الطلب بعد التعديل</dt>
            <dd>{formatPrice(summary.newOrderTotal, 'ILS')}</dd>
          </div>
        )}
        {summary.additionalNeeded > 0 && (
          <div>
            <dt>المبلغ الإضافي</dt>
            <dd>{formatPrice(summary.additionalNeeded, 'ILS')}</dd>
          </div>
        )}
        {(entry.payload?.paymentProof || payment.referenceNumber) && (
          <div>
            <dt>إثبات الدفع</dt>
            <dd>محفوظ بانتظار مراجعة المتجر</dd>
          </div>
        )}
      </dl>
    );
  }

  if (isPromoCodeOp(entry)) {
    return (
      <dl className="pending-orders-sheet__facts">
        <div>
          <dt>الكود</dt>
          <dd>{entry.code}</dd>
        </div>
        <div>
          <dt>النقاط</dt>
          <dd>لن تُضاف قبل التحقق من الكود</dd>
        </div>
      </dl>
    );
  }

  return null;
}

function cancelLabel(entry) {
  if (isStoreOrderOp(entry)) return 'إلغاء الطلب';
  if (isOrderModificationOp(entry)) return 'إلغاء التعديل';
  if (isPromoCodeOp(entry)) return 'حذف الكود';
  return 'إلغاء';
}

function cancelPrompt(entry) {
  if (isStoreOrderOp(entry)) {
    return 'سيتم إلغاء الطلب وإرجاع منتجاته إلى السلة. هل تريد المتابعة؟';
  }
  if (isOrderModificationOp(entry)) {
    return 'سيتم حذف التعديل المحفوظ وسيبقى الطلب بانتظار تعديلك. هل تريد المتابعة؟';
  }
  if (isPromoCodeOp(entry)) {
    return 'سيتم حذف الكود المحفوظ دون التحقق منه. هل تريد المتابعة؟';
  }
  return 'هل تريد إلغاء هذه العملية المحفوظة؟';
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
        const points = isPromoCodeOp(result.entry)
          ? (result.data?.rewards?.points || 0)
          : 0;
        toast(
          points > 0 ? `تم تفعيل الكود — +${points} نقطة` : 'تم تنفيذ العملية بنجاح',
          'success',
        );
        // Best-effort only — upload already removed the item from the queue.
        await refreshCachesAfterPendingSync(qc, [result]);
        if (items.length <= 1) onClose?.();
      } else if (result.offline) {
        toast('لا يوجد اتصال بالإنترنت حالياً', 'error');
      } else if (result.rateLimited) {
        toast('تم تجاوز حد الطلبات. انتظر قليلاً ثم حاول مرة أخرى.', 'error');
      } else {
        toast(
          getPendingOpErrorMessage(result.entry)
            || 'فشل تنفيذ العملية. يمكنك إعادة المحاولة يدوياً',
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
              const chain = getPendingOpChain(entry);
              const blocked = Boolean(chain) && items.some(
                (other) => other.id !== entry.id
                  && getPendingOpChain(other) === chain
                  && (other.createdAt || 0) < (entry.createdAt || 0),
              );
              const cancellable = canCancelPendingOp(entry, items);
              const cancelBlockReason = getPendingOpCancelBlockReason(entry, items);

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

                  <OrderDetails entry={entry} />

                  <StatusPill entry={entry} online={online} blocked={blocked} />

                  {getPendingOpErrorMessage(entry) && (
                    <p className="pending-orders-sheet__error">
                      {getPendingOpErrorMessage(entry)}
                    </p>
                  )}

                  {confirming ? (
                    <div className="pending-orders-sheet__confirm">
                      <p>{cancelPrompt(entry)}</p>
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
                        disabled={!online || blocked || uploading}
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
                        disabled={uploading || !cancellable}
                        title={cancelBlockReason || undefined}
                        onClick={() => setConfirmId(entry.id)}
                      >
                        <Trash2 size={14} />
                        {cancelLabel(entry)}
                      </button>
                    </div>
                  )}

                  {!cancellable && !confirming && cancelBlockReason && (
                    <p className="pending-orders-sheet__note">{cancelBlockReason}</p>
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
