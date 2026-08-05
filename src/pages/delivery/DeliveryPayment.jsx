import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, CheckCircle2, Truck } from 'lucide-react';
import { useDeliverySession, isCollectingDeliverySession } from '../../context/DeliverySessionContext';
import { useToast } from '../../shared/Toast';
import api from '../../api/axios';
import {
  createDefaultDeliveryPaymentDraft,
  getCompanyEnabledPaymentMethods,
  getDeliveryCompanyPaymentInfo,
  isDeliveryCashPayment,
  isDeliveryDigitalPayment,
  submitDeliveryPayment,
  validateDeliveryPaymentDraft,
} from '../../utils/deliveryPaymentHelpers';
import { rememberDeliveryPhone, getDefaultDeliveryPhone } from '../../utils/deliveryDefaultsStorage';
import { normalizeLocalPhone } from '../../utils/phoneValidation';
import { getPaymentMethodLabel } from '../../utils/checkoutConstants';
import DeliverySummaryCard from '../../components/delivery/DeliverySummaryCard';
import DeliveryPaymentMethodPicker from '../../components/delivery/DeliveryPaymentMethodPicker';
import CheckoutPageShell from '../../components/checkout/CheckoutPageShell';
import CheckoutFixedBar from '../../components/checkout/CheckoutFixedBar';
import CheckoutSelectorCard from '../../components/checkout/CheckoutSelectorCard';
import CheckoutBottomSheet from '../../components/checkout/CheckoutBottomSheet';
import StorePaymentInfoCard from '../../components/checkout/StorePaymentInfoCard';
import TransferVerificationSection from '../../components/checkout/TransferVerificationSection';
import '../../styles/delivery.css';
import '../../styles/checkout.css';

export default function DeliveryPayment() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const {
    session,
    confirmedOrderCount,
    storeCount,
    feeBreakdown,
    markSessionSubmitted,
  } = useDeliverySession();

  const [draft, setDraft] = useState(() => {
    const base = createDefaultDeliveryPaymentDraft();
    const phone = normalizeLocalPhone(
      session?.deliveryPhone || getDefaultDeliveryPhone() || '',
    );
    return phone ? { ...base, transferContactNumber: phone } : base;
  });
  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);

  useEffect(() => {
    if (!isCollectingDeliverySession(session) || confirmedOrderCount === 0) {
      navigate('/', { replace: true });
    }
  }, [session, confirmedOrderCount, navigate]);

  const enabledMethods = useMemo(
    () => getCompanyEnabledPaymentMethods(session?.company),
    [session?.company],
  );

  useEffect(() => {
    if (enabledMethods.length && !enabledMethods.includes(draft.paymentMethod)) {
      setDraft((prev) => ({ ...prev, paymentMethod: enabledMethods[0] }));
    }
  }, [enabledMethods, draft.paymentMethod]);

  const paymentInfo = useMemo(
    () => (isDeliveryDigitalPayment(draft.paymentMethod)
      ? getDeliveryCompanyPaymentInfo(session?.company, draft.paymentMethod)
      : null),
    [draft.paymentMethod, session?.company],
  );

  const handleDraftChange = (patch) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setValidationErrors({});
    setSubmitError(null);
  };

  const handlePaymentSelect = (method) => {
    handleDraftChange({ paymentMethod: method });
    setPaymentSheetOpen(false);
  };

  const handleSubmit = async () => {
    const validation = validateDeliveryPaymentDraft(draft, session.company);
    if (!validation.valid) {
      setValidationErrors({ general: validation.message });
      setSubmitError(validation.message);
      toast(validation.message, 'error');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      await submitDeliveryPayment(session, draft, { api, feeTotal: feeBreakdown.total });
      const phoneToRemember = draft.transferContactNumber || session.deliveryPhone;
      if (phoneToRemember?.trim()) {
        rememberDeliveryPhone(phoneToRemember);
      }
      markSessionSubmitted();
      navigate('/delivery/success', {
        replace: true,
        state: {
          companyName: session.company.nameAr || session.company.name,
          orderCount: confirmedOrderCount,
          totalFee: feeBreakdown.total,
        },
      });
    } catch (err) {
      const msg = err?.response?.data?.message
        || err?.message
        || 'تعذّر إرسال طلب التوصيل. حاول مجدداً.';
      setSubmitError(msg);
      toast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!session?.company) return null;

  return (
    <CheckoutPageShell
      title="دفع رسوم التوصيل"
      subtitle="الدفع لشركة التوصيل — وليس للمتاجر"
      backTo="/delivery/confirm"
      footer={(
        <CheckoutFixedBar
          label="تأكيد دفع التوصيل"
          icon={CheckCircle2}
          onClick={handleSubmit}
          loading={submitting}
          hint={submitError}
        />
      )}
    >
      <div className="delivery-page">
        <div className="delivery-page__notice delivery-page__notice--payment">
          <Truck size={18} />
          <div>
            <strong>دفع مستقل عن المتاجر</strong>
            <p>
              أنت تدفع رسوم التوصيل لـ
              {' '}
              {session.company.nameAr || session.company.name}
              {' '}
              فقط. مدفوعات الطلبات في المتاجر تمت أو ستتم بشكل منفصل.
            </p>
          </div>
        </div>

        <DeliverySummaryCard
          session={session}
          feeBreakdown={feeBreakdown}
          storeCount={storeCount}
          orderCount={confirmedOrderCount}
        />

        <CheckoutSelectorCard
          title="طريقة دفع التوصيل"
          value={getPaymentMethodLabel(draft.paymentMethod)}
          placeholder="اختر طريقة الدفع"
          icon={CreditCard}
          onPress={() => setPaymentSheetOpen(true)}
          onEdit={() => setPaymentSheetOpen(true)}
        >
          {isDeliveryCashPayment(draft.paymentMethod) && (
            <div className="checkout-selector-card__expand">
              <label className="checkout-notes-field">
                <span>ملاحظة (اختياري)</span>
                <textarea
                  value={draft.paymentNotes}
                  onChange={(e) => handleDraftChange({ paymentNotes: e.target.value })}
                  placeholder="أي تعليمات للسائق أو شركة التوصيل..."
                  rows={2}
                />
              </label>
            </div>
          )}

          {isDeliveryDigitalPayment(draft.paymentMethod) && (
            <div className="checkout-selector-card__expand checkout-selector-card__expand--payment">
              <StorePaymentInfoCard
                paymentInfo={paymentInfo}
                methodLabel={getPaymentMethodLabel(draft.paymentMethod)}
                entityLabel="شركة التوصيل"
              />
              <TransferVerificationSection
                draft={draft}
                onChange={handleDraftChange}
                errors={validationErrors}
              />
            </div>
          )}
        </CheckoutSelectorCard>
      </div>

      <CheckoutBottomSheet
        open={paymentSheetOpen}
        title="طرق دفع التوصيل"
        onClose={() => setPaymentSheetOpen(false)}
      >
        <DeliveryPaymentMethodPicker
          value={draft.paymentMethod}
          onSelect={handlePaymentSelect}
          enabledMethods={enabledMethods}
        />
      </CheckoutBottomSheet>
    </CheckoutPageShell>
  );
}
