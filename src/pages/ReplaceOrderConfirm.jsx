import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CloudOff, Loader2 } from 'lucide-react';
import { queryKeys } from '../lib/queryClient';
import { fetchOrderById, previewOrderReplacement } from '../services/orderService';
import {
  getReplacementDraft,
  clearReplacementDraft,
} from '../utils/replacementDraft';
import { formatPrice } from '../utils/currency';
import { createDefaultCheckoutDraft } from '../utils/checkoutConstants';
import { isDigitalPaymentMethod } from '../utils/storePaymentHelpers';
import { computeReplacementTotals, normalizeOrderPaymentMethod } from '../utils/replacementMath';
import {
  submitOrderModification,
  markOrderModificationPendingLocally,
} from '../utils/orderModificationActions';
import { isNetworkError } from '../utils/cartActions';
import { isBrowserOnline } from '../offline/networkStatus';
import { useNetworkStatus } from '../hooks/useOfflineSupport';
import DigitalPaymentPanel from '../components/checkout/DigitalPaymentPanel';
import api from '../api/axios';
import { useToast } from '../shared/Toast';
import '../styles/orders.css';
import '../styles/checkout.css';

function draftToApiPayment(draft, paymentMethod) {
  return {
    paymentMethod,
    paymentProof: draft.transferProofUrl || '',
    paymentProofImage: draft.transferProofUrl || '',
    transferName: draft.transferSenderName || '',
    transferPhone: draft.transferContactNumber || '',
    transferNumber: draft.transferReferenceNumber || '',
    paymentNotes: draft.transferNote || draft.paymentNotes || '',
    transferInformation: {
      senderName: draft.transferSenderName || '',
      contactNumber: draft.transferContactNumber || '',
      referenceNumber: draft.transferReferenceNumber || '',
      note: draft.transferNote || '',
    },
  };
}

function toApiItems(draftItems) {
  return draftItems.map((row) => ({
    itemId: row.itemId,
    itemType: row.itemType,
    quantity: row.quantity,
    purchaseMethod: row.purchaseMethod,
    requestedAmount: row.requestedAmount,
  }));
}

export default function ReplaceOrderConfirm() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();
  const online = useNetworkStatus();

  const draftItems = useMemo(() => getReplacementDraft(orderId), [orderId]);
  const [serverPreview, setServerPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewError, setPreviewError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [paymentDraft, setPaymentDraft] = useState(() => createDefaultCheckoutDraft());

  const { data: order } = useQuery({
    queryKey: queryKeys.orderDetail(orderId),
    queryFn: () => fetchOrderById(orderId),
    enabled: Boolean(orderId),
  });

  const storeId = order?.storeId || order?.store?._id || order?.store;
  const { data: storeData } = useQuery({
    queryKey: queryKeys.storeDetail(storeId),
    queryFn: async () => {
      const { data } = await api.get(`/stores/${storeId}`);
      return data?.store || data;
    },
    enabled: Boolean(storeId),
    staleTime: 5 * 60 * 1000,
  });

  const uiPaymentMethod = normalizeOrderPaymentMethod(order?.paymentMethod);

  // Computed on the device from the same formula the server uses, then
  // overridden by the server's own preview whenever it answers.
  const local = useMemo(
    () => computeReplacementTotals(order, draftItems),
    [order, draftItems],
  );

  const availableAmount = serverPreview?.availableAmount
    ?? serverPreview?.removedTotal
    ?? local.availableAmount;
  const selectedAmount = serverPreview?.replacementTotal ?? local.replacementTotal;
  const remainingAmount = serverPreview?.remainingAfterReplacement ?? local.remainingAmount;
  const additionalNeeded = serverPreview?.additionalNeeded ?? local.additionalNeeded;
  const newOrderTotal = serverPreview?.newOrderTotal ?? local.newOrderTotal;
  const totalPaidSoFar = serverPreview?.totalPaidSoFar ?? local.totalPaidSoFar;
  const paymentSurplus = serverPreview?.paymentSurplus ?? local.paymentSurplus;
  const hasPaymentSurplus = Boolean(serverPreview?.hasPaymentSurplus ?? local.hasPaymentSurplus);
  const needsDiffPayment = Boolean(
    serverPreview?.requiresDifferencePayment
    ?? (additionalNeeded > 0 && isDigitalPaymentMethod(uiPaymentMethod)),
  );
  const usingLocalPreview = !serverPreview;

  useEffect(() => {
    if (!draftItems.length) {
      setPreviewLoading(false);
      setPreviewError('لم يتم اختيار بدائل بعد');
      return undefined;
    }

    // Offline the local figures are the preview; no request is attempted.
    if (!isBrowserOnline()) {
      setPreviewLoading(false);
      setPreviewError('');
      return undefined;
    }

    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError('');

    previewOrderReplacement(orderId, { replacementItems: toApiItems(draftItems) })
      .then((data) => {
        if (!cancelled) setServerPreview(data);
      })
      .catch((err) => {
        if (cancelled) return;
        // Losing the connection must not block the screen — the local
        // calculation already covers it.
        if (!isNetworkError(err)) {
          setPreviewError(err.response?.data?.message || 'تعذّر حساب الفرق');
        }
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });

    return () => { cancelled = true; };
  }, [orderId, draftItems]);

  const handleSubmit = async () => {
    if (!draftItems.length) {
      toast('اختر منتجات بديلة أولاً', 'error');
      return;
    }
    if (needsDiffPayment
      && !paymentDraft.transferProofUrl
      && !paymentDraft.transferReferenceNumber) {
      toast('أدخل بيانات دفع الفرق أو أرفق إثبات التحويل', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitOrderModification({
        order,
        action: 'replace',
        payload: {
          replacementItems: toApiItems(draftItems),
          ...(needsDiffPayment ? draftToApiPayment(paymentDraft, order.paymentMethod) : {}),
        },
        summary: {
          availableAmount,
          replacementTotal: selectedAmount,
          newOrderTotal,
          additionalNeeded,
          itemCount: draftItems.length,
        },
      });

      clearReplacementDraft(orderId);
      toast(res.message, res.queuedOffline ? 'info' : 'success');

      if (res.queuedOffline) {
        markOrderModificationPendingLocally(qc, orderId);
      } else {
        await Promise.all([
          qc.invalidateQueries({ queryKey: queryKeys.myOrders }),
          qc.invalidateQueries({ queryKey: queryKeys.orderDetail(orderId) }),
        ]);
      }

      navigate(`/orders/${orderId}`, { replace: true });
    } catch (err) {
      toast(
        err.alreadyQueued
          ? err.message
          : (err.response?.data?.message || 'تعذّر إرسال البدائل'),
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const showSummary = draftItems.length > 0 && !previewError;

  return (
    <div className="orders-page modify-order-page text-right" dir="rtl">
      <header className="orders-page__header">
        <button type="button" className="orders-page__back" onClick={() => navigate(-1)}>
          <ArrowRight size={14} />
          رجوع
        </button>
        <h1 className="orders-page__title">تأكيد الاستبدال</h1>
      </header>

      {previewLoading && (
        <div className="orders-loading">
          <Loader2 className="animate-spin text-primary" size={28} />
        </div>
      )}

      {previewError && !previewLoading && (
        <div className="orders-error">
          <p>{previewError}</p>
          <button
            type="button"
            className="orders-page__retry-btn"
            onClick={() => navigate(`/store/${storeId}?replaceFor=${orderId}`)}
          >
            العودة لاختيار البدائل
          </button>
        </div>
      )}

      {showSummary && !previewLoading && (
        <>
          {!online && (
            <div className="modify-order-offline-note">
              <CloudOff size={16} />
              <p>
                لا يوجد اتصال حالياً. تم حساب المبالغ على جهازك وسيتم تأكيدها من
                المتجر بعد إرسال التعديل تلقائياً عند عودة الإنترنت.
              </p>
            </div>
          )}

          <section className="modify-order-section">
            <h2 className="modify-order-section__title">ملخص المبالغ</h2>
            <div className="replace-summary">
              <div className="replace-summary__row replace-summary__row--highlight">
                <span>المبلغ المتاح للاستبدال</span>
                <strong>{formatPrice(availableAmount)}</strong>
              </div>
              <div className="replace-summary__row">
                <span>قيمة البدائل المختارة</span>
                <strong>{formatPrice(selectedAmount)}</strong>
              </div>
              <div className="replace-summary__row">
                <span>المتبقي من المبلغ المتاح</span>
                <strong>{formatPrice(remainingAmount)}</strong>
              </div>
              <div className="replace-summary__row">
                <span>إجمالي الطلب بعد التعديل</span>
                <strong>{formatPrice(newOrderTotal)}</strong>
              </div>
              {additionalNeeded > 0 && (
                <div className={`replace-summary__row replace-summary__row--diff${needsDiffPayment ? ' is-due' : ''}`}>
                  <span>
                    {needsDiffPayment
                      ? 'المبلغ الإضافي المطلوب'
                      : 'زيادة على الفاتورة (تُحصّل مع الطلب)'}
                  </span>
                  <strong>{formatPrice(additionalNeeded)}</strong>
                </div>
              )}
              {hasPaymentSurplus && (
                <div className="replace-summary__row replace-summary__row--surplus">
                  <span>المدفوع أعلى من الفاتورة الجديدة</span>
                  <strong>{formatPrice(paymentSurplus)}</strong>
                </div>
              )}
            </div>
            {hasPaymentSurplus && (
              <p className="modify-order-hint modify-order-hint--warning">
                دفعت {formatPrice(totalPaidSoFar)} والفاتورة الجديدة {formatPrice(newOrderTotal)}.
                الفرق ({formatPrice(paymentSurplus)}) لا يُسترد تلقائياً — يراجعه المتجر عند
                تأكيد الطلب.
              </p>
            )}
            {usingLocalPreview && (
              <p className="modify-order-hint">
                المبالغ محسوبة محلياً وسيؤكدها المتجر عند مراجعة التعديل.
              </p>
            )}
          </section>

          <section className="modify-order-section">
            <h2 className="modify-order-section__title">البدائل المختارة</h2>
            <ul className="modify-order-items">
              {(serverPreview?.replacementItems || local.lines).map((item, index) => (
                <li key={`${item.item || item.itemId}-${index}`} className="modify-order-items__row">
                  <span>{item.name || 'منتج'}</span>
                  <span className="modify-order-items__meta">
                    {(item.purchaseMethod || 'quantity') === 'price'
                      ? 'بالقيمة'
                      : `×${item.quantity || 1}`}
                    {' · '}
                    {formatPrice(item.subtotal ?? item.lineTotal ?? 0)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {needsDiffPayment && (
            <section className="modify-order-section">
              <h2 className="modify-order-section__title">دفع الفرق</h2>
              <p className="modify-order-hint">
                استخدم نفس طريقة الدفع السابقة وأدخل بيانات تحويل الفرق
                {' '}
                ({formatPrice(additionalNeeded)}). دفعتك الأصلية تبقى كما هي،
                وهذه عملية دفع جديدة للفرق فقط يراجعها المتجر.
              </p>
              <DigitalPaymentPanel
                store={storeData}
                activeMethod={uiPaymentMethod}
                draft={paymentDraft}
                onChange={(patch) => setPaymentDraft((prev) => ({ ...prev, ...patch }))}
                errors={{}}
              />
            </section>
          )}

          <div className="modify-order-actions">
            <button
              type="button"
              className="modify-order-secondary"
              onClick={() => navigate(`/store/${storeId}?replaceFor=${orderId}`)}
              disabled={submitting}
            >
              تعديل البدائل
            </button>
            <button
              type="button"
              className="modify-order-primary"
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting
                ? 'جارٍ الإرسال...'
                : needsDiffPayment
                  ? 'إرسال بيانات الدفع وتأكيد الاستبدال'
                  : 'تأكيد الاستبدال'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
