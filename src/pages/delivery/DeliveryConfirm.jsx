import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2, MapPin, Phone, Truck, CreditCard,
} from 'lucide-react';
import { useDeliverySession, isCollectingDeliverySession } from '../../context/DeliverySessionContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../shared/Toast';
import DeliverySummaryCard from '../../components/delivery/DeliverySummaryCard';
import DeliveryPaymentMethodPicker from '../../components/delivery/DeliveryPaymentMethodPicker';
import CheckoutPageShell from '../../components/checkout/CheckoutPageShell';
import CheckoutFixedBar from '../../components/checkout/CheckoutFixedBar';
import CheckoutSelectorCard from '../../components/checkout/CheckoutSelectorCard';
import CheckoutBottomSheet from '../../components/checkout/CheckoutBottomSheet';
import StorePaymentInfoCard from '../../components/checkout/StorePaymentInfoCard';
import TransferVerificationSection from '../../components/checkout/TransferVerificationSection';
import PalestinianPhoneInput from '../../components/PalestinianPhoneInput';
import {
  getDefaultDeliveryAddress,
  getDefaultDeliveryPhone,
  setDefaultDeliveryAddress,
  setDefaultDeliveryPhone,
  rememberDeliveryPhone,
} from '../../utils/deliveryDefaultsStorage';
import {
  createDefaultDeliveryPaymentDraft,
  getCompanyEnabledPaymentMethods,
  getDeliveryCompanyPaymentInfo,
  isDeliveryCashPayment,
  isDeliveryDigitalPayment,
  submitDeliveryPayment,
  validateDeliveryPaymentDraft,
} from '../../utils/deliveryPaymentHelpers';
import { enqueuePendingDeliveryTrip } from '../../offline/pendingOrdersQueue';
import { isBrowserOnline } from '../../offline/networkStatus';
import { isNetworkError } from '../../utils/cartActions';
import { isValidLocalPhone, normalizeLocalPhone } from '../../utils/phoneValidation';
import { getPaymentMethodLabel } from '../../utils/checkoutConstants';
import api from '../../api/axios';
import '../../styles/delivery.css';
import '../../styles/checkout.css';

function resolveInitialAddress(session, user) {
  return (
    session?.deliveryAddress
    || getDefaultDeliveryAddress()
    || user?.address
    || ''
  ).trim();
}

function resolveInitialPhone(session, user) {
  const fromSession = session?.deliveryPhone || '';
  const fromDefault = getDefaultDeliveryPhone();
  const fromUser = user?.phone || '';
  return normalizeLocalPhone(fromSession || fromDefault || fromUser);
}

export default function DeliveryConfirm() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, updateUser, isAuth } = useAuth();
  const {
    session,
    confirmedOrderCount,
    storeCount,
    feeBreakdown,
    updateDeliveryDetails,
    markSessionSubmitted,
    clearSession,
  } = useDeliverySession();

  const [address, setAddress] = useState(() => resolveInitialAddress(session, user));
  const [phone, setPhone] = useState(() => resolveInitialPhone(session, user));
  const [saveAddressDefault, setSaveAddressDefault] = useState(false);
  const [savePhoneDefault, setSavePhoneDefault] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);

  const [draft, setDraft] = useState(() => {
    const base = createDefaultDeliveryPaymentDraft();
    const contact = normalizeLocalPhone(
      session?.deliveryPhone || getDefaultDeliveryPhone() || '',
    );
    return contact ? { ...base, transferContactNumber: contact } : base;
  });

  useEffect(() => {
    if (!isCollectingDeliverySession(session) || confirmedOrderCount === 0) {
      navigate('/', { replace: true });
    }
  }, [session, confirmedOrderCount, navigate]);

  useEffect(() => {
    if (!session?.sessionId) return;
    setAddress((prev) => prev || resolveInitialAddress(session, user));
    setPhone((prev) => prev || resolveInitialPhone(session, user));
  }, [session?.sessionId, user?.address, user?.phone]);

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

  const syncDetailsToSession = (nextAddress, nextPhone) => {
    updateDeliveryDetails({
      deliveryAddress: nextAddress,
      deliveryPhone: normalizeLocalPhone(nextPhone),
    });
  };

  const handleDraftChange = (patch) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setValidationErrors({});
    setSubmitError(null);
  };

  const handlePaymentSelect = (method) => {
    handleDraftChange({ paymentMethod: method });
    setPaymentSheetOpen(false);
  };

  const persistDefaults = async () => {
    const trimmedAddress = address.trim();
    const normalizedPhone = normalizeLocalPhone(phone);

    if (saveAddressDefault && trimmedAddress) {
      setDefaultDeliveryAddress(trimmedAddress);
      if (isAuth) {
        try {
          await api.patch('/users/me/profile', { address: trimmedAddress });
          updateUser({ address: trimmedAddress }, { silent: true });
        } catch {
          /* local default still saved */
        }
      }
    }

    if (savePhoneDefault && normalizedPhone) {
      setDefaultDeliveryPhone(normalizedPhone);
    }
  };

  const validateContact = () => {
    const errors = {};
    if (!address.trim()) errors.address = 'يرجى إدخال عنوان التوصيل';
    if (!isValidLocalPhone(phone)) errors.phone = 'يرجى إدخال رقم تواصل صحيح';
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      toast(Object.values(errors)[0], 'error');
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validateContact()) return;

    updateDeliveryDetails({
      deliveryAddress: address.trim(),
      deliveryPhone: normalizeLocalPhone(phone),
    });

    const sessionWithContact = {
      ...session,
      deliveryAddress: address.trim(),
      deliveryPhone: normalizeLocalPhone(phone),
    };

    const paymentValidation = validateDeliveryPaymentDraft(draft, session.company);
    if (!paymentValidation.valid) {
      setValidationErrors({ general: paymentValidation.message });
      setSubmitError(paymentValidation.message);
      toast(paymentValidation.message, 'error');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    const finish = (queuedOffline) => {
      const phoneToRemember = draft.transferContactNumber || sessionWithContact.deliveryPhone;
      if (phoneToRemember?.trim()) rememberDeliveryPhone(phoneToRemember);
      markSessionSubmitted();
      navigate('/delivery/success', {
        replace: true,
        state: {
          companyName: session.company.nameAr || session.company.name,
          orderCount: confirmedOrderCount,
          totalFee: feeBreakdown.total,
          queuedOffline,
        },
      });
    };

    const queueOffline = async () => {
      const orders = session.orders || [];
      await enqueuePendingDeliveryTrip({
        sessionId: session.sessionId,
        companyId: session.companyId,
        companyName: session.company.nameAr || session.company.name || '',
        orderIds: orders.map((o) => o.orderId).filter(Boolean),
        dependsOnOpIds: orders.filter((o) => !o.orderId).map((o) => o.pendingOpId),
        deliveryFee: feeBreakdown.total,
        deliveryAddress: sessionWithContact.deliveryAddress || '',
        contactNumber: sessionWithContact.deliveryPhone || draft.transferContactNumber || '',
        paymentMethod: draft.paymentMethod,
        paymentNotes: draft.paymentNotes || '',
        paymentProof: draft.transferProofUrl || '',
        transferInformation: {
          senderName: draft.transferSenderName || '',
          contactNumber: draft.transferContactNumber || sessionWithContact.deliveryPhone || '',
          referenceNumber: draft.transferReferenceNumber || '',
          note: draft.transferNote || '',
        },
        orderCount: confirmedOrderCount,
      });
      finish(true);
    };

    const hasUnsyncedOrders = (session.orders || []).some((o) => !o.orderId);

    try {
      await persistDefaults();

      if (!isBrowserOnline() || hasUnsyncedOrders) {
        await queueOffline();
        return;
      }

      await submitDeliveryPayment(sessionWithContact, draft, {
        api,
        feeTotal: feeBreakdown.total,
      });
      finish(false);
    } catch (err) {
      if (isNetworkError(err)) {
        try {
          await queueOffline();
          return;
        } catch {
          /* fall through */
        }
      }

      const msg = err?.response?.data?.message
        || err?.message
        || 'تعذّر إرسال طلب التوصيل. حاول مجدداً.';
      setSubmitError(msg);
      toast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelDelivery = () => {
    if (!window.confirm('إلغاء طلب التوصيل المعلّق؟ لن يتم حذف طلبات المتاجر.')) return;
    clearSession();
    navigate('/', { replace: true });
  };

  if (!session?.company) return null;

  return (
    <CheckoutPageShell
      title="تأكيد التوصيل"
      subtitle="راجع الطلبات والرسوم وطريقة الدفع ثم أكّد مرة واحدة"
      backTo="/"
      aboveBottomNav={false}
      footer={(
        <CheckoutFixedBar
          label="تأكيد طلب التوصيل"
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
              أنت تؤكد رسوم التوصيل لـ
              {' '}
              {session.company.nameAr || session.company.name}
              {' '}
              فقط. مدفوعات طلبات المتاجر منفصلة تماماً.
            </p>
          </div>
        </div>

        <DeliverySummaryCard
          session={session}
          feeBreakdown={feeBreakdown}
          storeCount={storeCount}
          orderCount={confirmedOrderCount}
        />

        <section className="delivery-contact-form" aria-label="بيانات التوصيل">
          <div className="delivery-contact-form__field">
            <label htmlFor="delivery-address" className="delivery-contact-form__label">
              <MapPin size={15} />
              عنوان التوصيل
            </label>
            <textarea
              id="delivery-address"
              className={`delivery-contact-form__textarea${fieldErrors.address ? ' delivery-contact-form__input--error' : ''}`}
              value={address}
              onChange={(e) => {
                const next = e.target.value;
                setAddress(next);
                setFieldErrors((prev) => ({ ...prev, address: undefined }));
                syncDetailsToSession(next, phone);
              }}
              rows={3}
              placeholder="المدينة، الحي، الشارع، أقرب معلم..."
              dir="rtl"
            />
            {fieldErrors.address && (
              <em className="delivery-contact-form__error">{fieldErrors.address}</em>
            )}
            <label className="delivery-contact-form__check">
              <input
                type="checkbox"
                checked={saveAddressDefault}
                onChange={(e) => setSaveAddressDefault(e.target.checked)}
              />
              <span>استخدم هذا العنوان في المرات القادمة</span>
            </label>
          </div>

          <div className="delivery-contact-form__field">
            <label className="delivery-contact-form__label">
              <Phone size={15} />
              رقم التواصل
            </label>
            <PalestinianPhoneInput
              value={phone}
              onValueChange={(val) => {
                setPhone(val);
                setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                syncDetailsToSession(address, val);
              }}
              showHint
            />
            {fieldErrors.phone && (
              <em className="delivery-contact-form__error">{fieldErrors.phone}</em>
            )}
            <label className="delivery-contact-form__check">
              <input
                type="checkbox"
                checked={savePhoneDefault}
                onChange={(e) => setSavePhoneDefault(e.target.checked)}
              />
              <span>استخدم هذا الرقم في المرات القادمة</span>
            </label>
          </div>
        </section>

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

        <button
          type="button"
          className="delivery-page__cancel"
          onClick={handleCancelDelivery}
        >
          إلغاء طلب التوصيل
        </button>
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
