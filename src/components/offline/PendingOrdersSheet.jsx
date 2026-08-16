import React, { useState } from 'react';
import {
  CloudOff, Loader2, Store, Trophy, Trash2, ShoppingCart, Truck,
  PackageSearch, Ticket,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import CheckoutResponsiveDialog from '../checkout/CheckoutResponsiveDialog';
import { useNetworkStatus, usePendingOrders } from '../../hooks/useOfflineSupport';
import {
  canCancelPendingOp,
  formatPendingOrderTime,
  getModificationActionLabel,
  getPendingOpCancelBlockReason,
  getPendingOpChain,
  getPendingOpErrorMessage,
  getPendingOpSubtitle,
  getPendingOpType,
  getPendingOpTypeLabel,
  getPendingOrderStatusLabel,
  isCartLineOp,
  isCompetitionOp,
  isDeliveryTripOp,
  isOrderModificationOp,
  isPromoCodeOp,
  isStoreOrderOp,
  PENDING_OP_TYPE,
  PENDING_ORDER_STATUS,
} from '../../offline/pendingOrdersQueue';
import { refreshCachesAfterPendingSync } from '../../utils/pendingOpsRefresh';
import { getPaymentMethodLabel, getDeliveryMethodLabel } from '../../utils/checkoutConstants';
import { formatPrice } from '../../utils/currency';
import { useToast } from '../../shared/Toast';
import '../../styles/checkoutReview.css';
import '../../styles/pendingOrdersModal.css';

function getCompactOpLabel(entry) {
  switch (getPendingOpType(entry)) {
    case PENDING_OP_TYPE.COMPETITION_CHANCE:
      return 'إضافة فرصة';
    case PENDING_OP_TYPE.COMPETITION_JOIN:
      return 'مشاركة في مسابقة';
    case PENDING_OP_TYPE.PROMO_CODE:
      return 'إضافة نقطة';
    case PENDING_OP_TYPE.STORE_ORDER:
      return 'طلب من متجر';
    case PENDING_OP_TYPE.DELIVERY_TRIP:
      return 'طلب دلفري';
    case PENDING_OP_TYPE.CART_LINE:
      return 'تعديل على السلة';
    case PENDING_OP_TYPE.ORDER_MODIFICATION:
      return 'تعديل طلب';
    default:
      return getPendingOpTypeLabel(entry);
  }
}

function StatusPill({ entry, online, blocked }) {
  const status = entry?.status || PENDING_ORDER_STATUS.WAITING;
  const label = getPendingOrderStatusLabel(entry, { online, blocked });
  const tone = status === PENDING_ORDER_STATUS.UPLOADING
    ? 'uploading'
    : status === PENDING_ORDER_STATUS.FAILED
      ? 'failed'
      : 'waiting';

  return (
    <span className={`pending-queue-review__status pending-queue-review__status--${tone}`}>
      {status === PENDING_ORDER_STATUS.UPLOADING && (
        <Loader2 size={12} className="pending-queue-review__status-spin" />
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
      <div className="pending-queue-review__details">
        {containers.map((container) => (
          <div key={container.storeId} className="pending-queue-review__store">
            {containers.length > 1 && (
              <p className="pending-queue-review__store-name">{container.storeName || 'متجر'}</p>
            )}
            <ul className="pending-queue-review__lines">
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

        <dl className="pending-queue-review__facts">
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
      <dl className="pending-queue-review__facts">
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
      <dl className="pending-queue-review__facts">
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
      <dl className="pending-queue-review__facts">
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

  if (isCompetitionOp(entry)) {
    return (
      <dl className="pending-queue-review__facts">
        <div>
          <dt>المسابقة</dt>
          <dd>{entry.competitionTitle || 'مسابقة'}</dd>
        </div>
        <div>
          <dt>عدد المشاركات</dt>
          <dd>{entry.entries || 1}</dd>
        </div>
      </dl>
    );
  }

  if (isCartLineOp(entry)) {
    return (
      <dl className="pending-queue-review__facts">
        <div>
          <dt>العنصر</dt>
          <dd>{entry.itemName || 'عنصر'}</dd>
        </div>
        {entry.targetQuantity > 0 && (
          <div>
            <dt>الكمية</dt>
            <dd>{entry.targetQuantity}</dd>
          </div>
        )}
        {entry.targetAmount > 0 && (
          <div>
            <dt>القيمة</dt>
            <dd>{formatPrice(entry.targetAmount, 'ILS')}</dd>
          </div>
        )}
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
    syncNow,
    cancelOne,
  } = usePendingOrders();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [reviewEntry, setReviewEntry] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [busyAll, setBusyAll] = useState(false);

  const closeReview = () => {
    setReviewEntry(null);
    setConfirmId(null);
  };

  const handleSendAll = async () => {
    if (!online) {
      toast('لا يوجد اتصال بالإنترنت حالياً', 'error');
      return;
    }
    if (syncing || busyAll || !items.length) return;

    setBusyAll(true);
    try {
      const result = await syncNow();

      if (result.offline) {
        toast('لا يوجد اتصال بالإنترنت حالياً', 'error');
        return;
      }
      if (result.busy) return;

      if (result.rateLimited) {
        toast('تم تجاوز حد الطلبات. انتظر قليلاً ثم حاول مرة أخرى.', 'error');
        return;
      }

      if (result.sent > 0) {
        await refreshCachesAfterPendingSync(qc, result.results);
        toast(
          result.sent === 1
            ? 'تم إرسال العملية بنجاح'
            : `تم إرسال ${result.sent} عمليات بنجاح`,
          'success',
        );
      }

      if (result.failed > 0 && result.sent === 0) {
        toast('فشل إرسال العمليات. راجع التفاصيل وحاول مرة أخرى.', 'error');
      } else if (result.failed > 0) {
        toast('تم إرسال بعض العمليات وفشل البعض الآخر.', 'error');
      }

      if (result.failed === 0 && result.skipped === 0 && result.sent > 0) {
        onClose?.();
      }
    } finally {
      setBusyAll(false);
    }
  };

  const handleCancel = async (id) => {
    setBusyId(id);
    try {
      await cancelOne(id);
      setConfirmId(null);
      closeReview();
      toast('تم إلغاء العملية المحفوظة.', 'info');
      if (items.length <= 1) onClose?.();
    } finally {
      setBusyId(null);
    }
  };

  const reviewBlocked = reviewEntry ? items.some(
    (other) => other.id !== reviewEntry.id
      && getPendingOpChain(other) === getPendingOpChain(reviewEntry)
      && (other.createdAt || 0) < (reviewEntry.createdAt || 0),
  ) : false;

  const reviewCancellable = reviewEntry
    ? canCancelPendingOp(reviewEntry, items)
    : false;
  const reviewCancelBlockReason = reviewEntry
    ? getPendingOpCancelBlockReason(reviewEntry, items)
    : null;

  const sendingAll = syncing || busyAll;

  return (
    <>
      <CheckoutResponsiveDialog
        open={open}
        title="طلبات سيتم إرسالها عند عودة الإنترنت"
        onClose={onClose}
        footer={(
          <div className="pending-queue-modal__footer">
            <button
              type="button"
              className="cr-dialog__btn cr-dialog__btn--primary pending-queue-modal__footer-btn"
              disabled={!online || sendingAll || !items.length}
              onClick={handleSendAll}
            >
              {sendingAll ? (
                <>
                  <Loader2 size={16} className="pending-queue-review__status-spin" />
                  جاري الإرسال...
                </>
              ) : (
                'إرسال الآن'
              )}
            </button>
            <button
              type="button"
              className="cr-dialog__btn cr-dialog__btn--ghost pending-queue-modal__footer-btn"
              onClick={onClose}
            >
              إلغاء
            </button>
          </div>
        )}
      >
        <div className="pending-queue-modal" dir="rtl">
          {!items.length ? (
            <p className="pending-queue-modal__empty">لا توجد عمليات بانتظار الإرسال</p>
          ) : (
            <ul className="pending-queue-modal__list">
              {items.map((entry) => (
                <li key={entry.id} className="pending-queue-modal__card">
                  <div className="pending-queue-modal__card-main">
                    <span className="pending-queue-modal__dot" aria-hidden />
                    <span className="pending-queue-modal__label">{getCompactOpLabel(entry)}</span>
                  </div>
                  <button
                    type="button"
                    className="pending-queue-modal__review-btn"
                    onClick={() => setReviewEntry(entry)}
                  >
                    مراجعة الطلب
                  </button>
                </li>
              ))}
            </ul>
          )}

          {!online && items.length > 0 && (
            <p className="pending-queue-modal__hint">
              <CloudOff size={14} />
              بمجرد عودة الإنترنت سيتم تنفيذ العمليات تلقائياً.
            </p>
          )}
        </div>
      </CheckoutResponsiveDialog>

      <CheckoutResponsiveDialog
        open={Boolean(reviewEntry)}
        title="مراجعة الطلب"
        onClose={closeReview}
        footer={reviewEntry && !confirmId ? (
          <div className="pending-queue-modal__footer">
            {reviewCancellable && (
              <button
                type="button"
                className="cr-dialog__btn cr-dialog__btn--ghost pending-queue-modal__footer-btn pending-queue-modal__footer-btn--danger"
                disabled={Boolean(busyId)}
                onClick={() => setConfirmId(reviewEntry.id)}
              >
                <Trash2 size={14} />
                {cancelLabel(reviewEntry)}
              </button>
            )}
            <button
              type="button"
              className="cr-dialog__btn cr-dialog__btn--primary pending-queue-modal__footer-btn"
              onClick={closeReview}
            >
              حسناً
            </button>
          </div>
        ) : null}
      >
        {reviewEntry && (
          <div className="pending-queue-review" dir="rtl">
            <div className="pending-queue-review__head">
              <div className="pending-queue-review__icon" aria-hidden>
                <OpIcon entry={reviewEntry} />
              </div>
              <div className="pending-queue-review__meta">
                <p className="pending-queue-review__type">{getCompactOpLabel(reviewEntry)}</p>
                <p className="pending-queue-review__subtitle">{getPendingOpSubtitle(reviewEntry)}</p>
                <p className="pending-queue-review__time">
                  {formatPendingOrderTime(reviewEntry.createdAt)}
                </p>
              </div>
            </div>

            <OrderDetails entry={reviewEntry} />

            <StatusPill entry={reviewEntry} online={online} blocked={reviewBlocked} />

            {getPendingOpErrorMessage(reviewEntry) && (
              <p className="pending-queue-review__error">
                {getPendingOpErrorMessage(reviewEntry)}
              </p>
            )}

            {!reviewCancellable && reviewCancelBlockReason && (
              <p className="pending-queue-review__note">{reviewCancelBlockReason}</p>
            )}

            {confirmId === reviewEntry.id && (
              <div className="pending-queue-review__confirm">
                <p>{cancelPrompt(reviewEntry)}</p>
                <div className="pending-queue-review__confirm-actions">
                  <button
                    type="button"
                    className="pending-queue-review__confirm-btn pending-queue-review__confirm-btn--danger"
                    disabled={Boolean(busyId)}
                    onClick={() => handleCancel(reviewEntry.id)}
                  >
                    {busyId === reviewEntry.id ? (
                      <Loader2 size={14} className="pending-queue-review__status-spin" />
                    ) : (
                      'تأكيد الإلغاء'
                    )}
                  </button>
                  <button
                    type="button"
                    className="pending-queue-review__confirm-btn pending-queue-review__confirm-btn--ghost"
                    disabled={Boolean(busyId)}
                    onClick={() => setConfirmId(null)}
                  >
                    تراجع
                  </button>
                </div>
              </div>
            )}

            {(activeUploadId === reviewEntry.id
              || reviewEntry.status === PENDING_ORDER_STATUS.UPLOADING) && (
              <p className="pending-queue-review__note">جاري إرسال هذه العملية...</p>
            )}
          </div>
        )}
      </CheckoutResponsiveDialog>
    </>
  );
}
