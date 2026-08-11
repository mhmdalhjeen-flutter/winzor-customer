import { useEffect, useMemo, useState } from 'react';
import { CreditCard } from 'lucide-react';
import {
  getPaymentMethodLabel,
  createDefaultCheckoutDraft,
} from '../../utils/checkoutConstants';
import {
  isDigitalPaymentMethod,
  normalizeOrderPaymentMethod,
  toApiPaymentMethod,
} from '../../utils/storePaymentHelpers';
import useStorePaymentConfig from '../../hooks/useStorePaymentConfig';
import DigitalPaymentPanel from '../checkout/DigitalPaymentPanel';
import {
  buildDifferencePaymentPayload,
  buildPaymentDraftFromOrder,
  hasDifferencePaymentProof,
} from '../../utils/modificationPayment';
import { submitOrderModification, markOrderModificationPendingLocally } from '../../utils/orderModificationActions';
import { formatPrice } from '../../utils/currency';

const PAYMENT_METHOD_DECISIONS = {
  KEEP_CURRENT: 'keep_current',
  ACCEPT_SUGGESTED: 'accept_suggested',
  CHOOSE_METHOD: 'choose_method',
};

function normalizeUiMethod(method) {
  return normalizeOrderPaymentMethod(method);
}

export default function ModifyOrderPaymentPanel({
  order,
  orderId,
  mod,
  storeId,
  submitting,
  setSubmitting,
  qc,
  toast,
  afterSuccess,
}) {
  const reason = mod?.reason;
  const [paymentDraft, setPaymentDraft] = useState(() => createDefaultCheckoutDraft());
  const [chosenMethod, setChosenMethod] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  const embeddedStore = order?.store && typeof order.store === 'object' ? order.store : null;
  const { config: paymentConfig, isLoading: paymentConfigLoading } = useStorePaymentConfig(storeId, {
    store: embeddedStore,
    enabled: Boolean(storeId),
  });

  const storeForPayment = useMemo(() => {
    if (!paymentConfig && !embeddedStore) return null;
    return {
      ...(embeddedStore || {}),
      paymentSettings: paymentConfig?.paymentSettings || embeddedStore?.paymentSettings || {},
      enabledPaymentMethods: paymentConfig?.enabledPaymentMethods
        || embeddedStore?.enabledPaymentMethods
        || [],
    };
  }, [embeddedStore, paymentConfig]);

  const currentMethod = normalizeUiMethod(mod?.currentPaymentMethod || order?.paymentMethod);
  const suggestedMethod = normalizeUiMethod(mod?.suggestedPaymentMethod || '');
  const storeName = order?.storeName || order?.store?.name || 'المتجر';

  const enabledMethods = useMemo(() => {
    const list = storeForPayment?.enabledPaymentMethods || [];
    return list.map(normalizeUiMethod).filter((id) => id && id !== currentMethod);
  }, [storeForPayment, currentMethod]);

  const selectedMethod = chosenMethod || suggestedMethod;

  useEffect(() => {
    if (reason === 'payment_data_review' && order) {
      setPaymentDraft(buildPaymentDraftFromOrder(order));
    }
  }, [reason, order]);

  const uiPaymentMethod = normalizeUiMethod(order?.paymentMethod);

  const submitPaymentMethodResponse = async (decision, methodOverride = '') => {
    setSubmitting(true);
    try {
      const targetMethod = methodOverride || chosenMethod || suggestedMethod;
      const payload = {
        decision,
        ...(decision === PAYMENT_METHOD_DECISIONS.CHOOSE_METHOD
          ? { paymentMethod: toApiPaymentMethod(targetMethod) }
          : {}),
        ...(paymentNotes.trim() ? { paymentNotes: paymentNotes.trim() } : {}),
        ...(decision !== PAYMENT_METHOD_DECISIONS.KEEP_CURRENT && isDigitalPaymentMethod(targetMethod)
          ? buildDifferencePaymentPayload(paymentDraft, targetMethod)
          : {}),
      };

      if (
        decision !== PAYMENT_METHOD_DECISIONS.KEEP_CURRENT
        && isDigitalPaymentMethod(targetMethod)
        && !hasDifferencePaymentProof(paymentDraft)
      ) {
        toast('أدخل بيانات التحويل أو أرفق إيصال الدفع', 'error');
        setSubmitting(false);
        return;
      }

      const res = await submitOrderModification({
        order,
        action: 'respond_payment_method',
        payload,
      });

      toast(res.message, res.queuedOffline ? 'info' : 'success');
      if (res.queuedOffline) {
        markOrderModificationPendingLocally(qc, orderId);
      }
      await afterSuccess(res);
    } catch (err) {
      toast(err.response?.data?.message || 'تعذّر إرسال الرد', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const submitPaymentDataReview = async () => {
    if (!hasDifferencePaymentProof(paymentDraft)) {
      toast('أدخل بيانات التحويل أو أرفق إيصال الدفع', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitOrderModification({
        order,
        action: 'resubmit_payment_data',
        payload: buildDifferencePaymentPayload(paymentDraft, order.paymentMethod),
      });
      toast(res.message, res.queuedOffline ? 'info' : 'success');
      if (res.queuedOffline) {
        markOrderModificationPendingLocally(qc, orderId);
      }
      await afterSuccess(res);
    } catch (err) {
      toast(err.response?.data?.message || 'تعذّر إرسال بيانات الدفع', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (reason === 'payment_method_change_suggested' && isDigitalPaymentMethod(order?.paymentMethod)) {
    return (
      <section className="modify-order-section">
        <h2 className="modify-order-section__title">
          <CreditCard size={16} />
          مراجعة بيانات الدفع
        </h2>
        <p className="modify-order-hint">
          يطلب متجر
          {' '}
          <strong>{storeName}</strong>
          {' '}
          مراجعة بيانات الدفع. لا يمكن تغيير طريقة الدفع الإلكترونية — يرجى إعادة إرسال
          بيانات التحويل الصحيحة.
        </p>
        <DigitalPaymentPanel
          store={storeForPayment}
          activeMethod={currentMethod}
          draft={paymentDraft}
          onChange={(patch) => setPaymentDraft((prev) => ({ ...prev, ...patch }))}
          errors={{}}
          loading={paymentConfigLoading}
        />
        <div className="modify-order-actions">
          <button
            type="button"
            className="modify-order-primary"
            disabled={submitting}
            onClick={submitPaymentDataReview}
          >
            {submitting ? 'جارٍ الإرسال...' : 'إرسال بيانات الدفع'}
          </button>
        </div>
      </section>
    );
  }

  if (reason === 'payment_method_change_suggested') {
    return (
      <section className="modify-order-section">
        <h2 className="modify-order-section__title">
          <CreditCard size={16} />
          اقتراح تغيير طريقة الدفع
        </h2>
        <p className="modify-order-hint">
          صاحب متجر
          {' '}
          <strong>{storeName}</strong>
          {' '}
          يقترح تغيير طريقة الدفع. أنت حر في قبول الاقتراح أو اختيار طريقة أخرى أو
          الإبقاء على الطريقة الحالية.
        </p>
        {mod?.storeNote && (
          <p className="modify-order-hint modify-order-hint--note">
            ملاحظة المتجر:
            {' '}
            {mod.storeNote}
          </p>
        )}
        <div className="replace-summary">
          <div className="replace-summary__row">
            <span>طريقة الدفع الحالية</span>
            <strong>{getPaymentMethodLabel(currentMethod)}</strong>
          </div>
          <div className="replace-summary__row replace-summary__row--highlight">
            <span>الطريقة المقترحة</span>
            <strong>{getPaymentMethodLabel(suggestedMethod)}</strong>
          </div>
        </div>

        {enabledMethods.length > 0 && (
          <div className="modify-order-payment-options">
            <p className="modify-order-section__subtitle">طرق بديلة أخرى</p>
            {enabledMethods
              .filter((methodId) => methodId !== suggestedMethod)
              .map((methodId) => (
                <label key={methodId} className="modify-order-payment-option">
                  <input
                    type="radio"
                    name="altPaymentMethod"
                    checked={chosenMethod === methodId}
                    onChange={() => setChosenMethod(methodId)}
                  />
                  <span>{getPaymentMethodLabel(methodId)}</span>
                </label>
              ))}
          </div>
        )}

        {isDigitalPaymentMethod(chosenMethod || suggestedMethod) && (
          <DigitalPaymentPanel
            store={storeForPayment}
            activeMethod={chosenMethod || suggestedMethod}
            draft={paymentDraft}
            onChange={(patch) => setPaymentDraft((prev) => ({ ...prev, ...patch }))}
            errors={{}}
            loading={paymentConfigLoading}
          />
        )}

        <label className="checkout-notes-field">
          <span>ملاحظة (اختياري)</span>
          <textarea
            value={paymentNotes}
            onChange={(e) => setPaymentNotes(e.target.value)}
            rows={2}
            placeholder="أي تفاصيل للمتجر..."
          />
        </label>

        <div className="modify-order-actions">
          <button
            type="button"
            className="modify-order-secondary"
            disabled={submitting}
            onClick={() => submitPaymentMethodResponse(PAYMENT_METHOD_DECISIONS.KEEP_CURRENT)}
          >
            الإبقاء على الطريقة الحالية
          </button>
          <button
            type="button"
            className="modify-order-primary"
            disabled={submitting}
            onClick={() => submitPaymentMethodResponse(
              chosenMethod
                ? PAYMENT_METHOD_DECISIONS.CHOOSE_METHOD
                : PAYMENT_METHOD_DECISIONS.ACCEPT_SUGGESTED,
              chosenMethod || suggestedMethod,
            )}
          >
            {submitting ? 'جارٍ الإرسال...' : chosenMethod ? 'تأكيد الطريقة المختارة' : 'قبول الطريقة المقترحة'}
          </button>
        </div>
      </section>
    );
  }

  if (reason === 'payment_data_review') {
    return (
      <section className="modify-order-section">
        <h2 className="modify-order-section__title">
          <CreditCard size={16} />
          مراجعة بيانات الدفع
        </h2>
        <p className="modify-order-hint">
          يطلب متجر
          {' '}
          <strong>{storeName}</strong>
          {' '}
          مراجعة بيانات التحويل. يمكنك تصحيح البيانات أو إعادة إرفاق الإيصال.
        </p>
        {mod?.storeNote && (
          <p className="modify-order-hint modify-order-hint--warning">
            {mod.storeNote}
          </p>
        )}
        <div className="replace-summary">
          <div className="replace-summary__row">
            <span>طريقة الدفع</span>
            <strong>{getPaymentMethodLabel(uiPaymentMethod)}</strong>
          </div>
          <div className="replace-summary__row">
            <span>مبلغ الطلب</span>
            <strong>{formatPrice(order?.originalTotal ?? order?.total ?? 0)}</strong>
          </div>
        </div>
        <DigitalPaymentPanel
          store={storeForPayment}
          activeMethod={uiPaymentMethod}
          draft={paymentDraft}
          onChange={(patch) => setPaymentDraft((prev) => ({ ...prev, ...patch }))}
          errors={{}}
          loading={paymentConfigLoading}
        />
        <div className="modify-order-actions">
          <button
            type="button"
            className="modify-order-primary"
            disabled={submitting}
            onClick={submitPaymentDataReview}
          >
            {submitting ? 'جارٍ الإرسال...' : 'إرسال بيانات الدفع المحدّثة'}
          </button>
        </div>
      </section>
    );
  }

  return null;
}
