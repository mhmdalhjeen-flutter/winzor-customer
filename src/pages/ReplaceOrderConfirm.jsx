import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Loader2 } from 'lucide-react';
import { queryKeys } from '../lib/queryClient';
import {
  fetchOrderById,
  previewOrderReplacement,
  resolveOrderModification,
} from '../services/orderService';
import {
  getReplacementDraft,
  clearReplacementDraft,
} from '../utils/replacementDraft';
import { formatPrice } from '../utils/currency';
import { createDefaultCheckoutDraft } from '../utils/checkoutConstants';
import { isDigitalPaymentMethod } from '../utils/storePaymentHelpers';
import DigitalPaymentPanel from '../components/checkout/DigitalPaymentPanel';
import api from '../api/axios';
import { useToast } from '../shared/Toast';
import '../styles/orders.css';
import '../styles/checkout.css';

function toUiPaymentMethod(method) {
  if (method === 'bank') return 'bank_palestine';
  return method || '';
}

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

export default function ReplaceOrderConfirm() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();

  const draftItems = useMemo(() => getReplacementDraft(orderId), [orderId]);
  const [preview, setPreview] = useState(null);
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

  const uiPaymentMethod = toUiPaymentMethod(order?.paymentMethod);
  const availableAmount = preview?.availableAmount ?? preview?.removedTotal ?? 0;
  const selectedAmount = preview?.replacementTotal ?? 0;
  const remainingAmount = preview?.remainingAfterReplacement
    ?? Math.max(0, availableAmount - selectedAmount);
  const additionalNeeded = preview?.additionalNeeded
    ?? Math.max(0, selectedAmount - availableAmount);
  const needsDiffPayment = Boolean(
    preview?.requiresDifferencePayment
    ?? (additionalNeeded > 0 && isDigitalPaymentMethod(uiPaymentMethod)),
  );

  useEffect(() => {
    let cancelled = false;
    async function loadPreview() {
      if (!draftItems.length) {
        setPreviewLoading(false);
        setPreviewError('لم يتم اختيار بدائل بعد');
        return;
      }
      setPreviewLoading(true);
      setPreviewError('');
      try {
        const data = await previewOrderReplacement(orderId, {
          replacementItems: draftItems.map((row) => ({
            itemId: row.itemId,
            itemType: row.itemType,
            quantity: row.quantity,
            purchaseMethod: row.purchaseMethod,
            requestedAmount: row.requestedAmount,
          })),
        });
        if (!cancelled) setPreview(data);
      } catch (err) {
        if (!cancelled) {
          setPreviewError(err.response?.data?.message || 'تعذّر حساب الفرق');
        }
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }
    loadPreview();
    return () => { cancelled = true; };
  }, [orderId, draftItems]);

  const handleSubmit = async () => {
    if (!draftItems.length) {
      toast('اختر منتجات بديلة أولاً', 'error');
      return;
    }
    if (needsDiffPayment) {
      if (!paymentDraft.transferProofUrl && !paymentDraft.transferReferenceNumber) {
        toast('أدخل بيانات دفع الفرق أو أرفق إثبات التحويل', 'error');
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        action: 'replace',
        replacementItems: draftItems.map((row) => ({
          itemId: row.itemId,
          itemType: row.itemType,
          quantity: row.quantity,
          purchaseMethod: row.purchaseMethod,
          requestedAmount: row.requestedAmount,
        })),
        ...(needsDiffPayment ? draftToApiPayment(paymentDraft, order.paymentMethod) : {}),
      };
      const res = await resolveOrderModification(orderId, payload);
      clearReplacementDraft(orderId);
      toast(res.message || 'تم تحديث الطلب', 'success');
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.myOrders }),
        qc.invalidateQueries({ queryKey: queryKeys.orderDetail(orderId) }),
      ]);
      navigate(`/orders/${orderId}`, { replace: true });
    } catch (err) {
      toast(err.response?.data?.message || 'تعذّر إرسال البدائل', 'error');
    } finally {
      setSubmitting(false);
    }
  };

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

      {preview && !previewLoading && (
        <>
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
                <strong>{formatPrice(preview.newOrderTotal)}</strong>
              </div>
              {additionalNeeded > 0 && (
                <div className={`replace-summary__row replace-summary__row--diff${needsDiffPayment ? ' is-due' : ''}`}>
                  <span>
                    {needsDiffPayment
                      ? 'المبلغ الإضافي المطلوب'
                      : 'زيادة على الفاتورة (تُحسب حسب طريقة الدفع)'}
                  </span>
                  <strong>{formatPrice(additionalNeeded)}</strong>
                </div>
              )}
            </div>
          </section>

          <section className="modify-order-section">
            <h2 className="modify-order-section__title">البدائل المختارة</h2>
            <ul className="modify-order-items">
              {(preview.replacementItems || draftItems).map((item, idx) => (
                <li key={`${item.item || item.itemId}-${idx}`} className="modify-order-items__row">
                  <span>{item.name || 'منتج'}</span>
                  <span className="modify-order-items__meta">
                    ×{item.quantity || 1}
                    {item.subtotal != null && ` · ${formatPrice(item.subtotal)}`}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {needsDiffPayment && (
            <section className="modify-order-section">
              <h2 className="modify-order-section__title">دفع الفرق</h2>
              <p className="modify-order-hint">
                استخدم نفس طريقة الدفع السابقة وأدخل بيانات التحويل للفرق
                {' '}
                ({formatPrice(additionalNeeded)}).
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
                  ? 'دفع الفرق وتأكيد الاستبدال'
                  : 'تأكيد الاستبدال'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
