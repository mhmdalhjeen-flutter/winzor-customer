import React, {
  useEffect, useMemo, useState, useCallback, useRef,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { Truck, Plus, X } from 'lucide-react';
import { useDeliverySession, isCollectingDeliverySession } from '../../context/DeliverySessionContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../shared/Toast';
import DeliveryCompanyLogo from '../../components/delivery/DeliveryCompanyLogo';
import DeliveryInvoiceReviewModal from '../../components/delivery/DeliveryInvoiceReviewModal';
import CheckoutPageShell from '../../components/checkout/CheckoutPageShell';
import CheckoutFixedBar from '../../components/checkout/CheckoutFixedBar';
import CheckoutResponsiveDialog from '../../components/checkout/CheckoutResponsiveDialog';
import DigitalPaymentPanel from '../../components/checkout/DigitalPaymentPanel';
import CheckoutPaymentOptions, { getDisplayLabel } from '../../components/checkout/review/CheckoutPaymentOptions';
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
  submitDeliveryPayment,
  validateDeliveryPaymentDraft,
} from '../../utils/deliveryPaymentHelpers';
import {
  isDigitalPaymentMethod,
  isSimplePaymentMethod,
} from '../../utils/storePaymentHelpers';
import { enqueuePendingDeliveryTrip } from '../../offline/pendingOrdersQueue';
import { isBrowserOnline } from '../../offline/networkStatus';
import { isNetworkError } from '../../utils/cartActions';
import { isValidLocalPhone, normalizeLocalPhone } from '../../utils/phoneValidation';
import { getPaymentMethodLabel } from '../../utils/checkoutConstants';
import { formatPrice } from '../../utils/currency';
import {
  scrollToCheckoutTarget,
  DELIVERY_SCROLL_TARGETS,
} from '../../utils/checkoutScroll';
import api from '../../api/axios';
import '../../styles/delivery.css';
import '../../styles/checkout.css';
import '../../styles/checkoutReview.css';

const ADDRESS_PLACEHOLDER = 'أدخل عنوانك بالتفصيل مثل (السرايا - برج الطباع - الطابق السادس - مركز سند التعليمي)';
const DRIVER_NOTE_PLACEHOLDER = 'اكتب ملاحظتك للسائق...';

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
  const [driverNote, setDriverNote] = useState('');
  const [showDriverNote, setShowDriverNote] = useState(false);
  const [saveAddressDefault, setSaveAddressDefault] = useState(false);
  const [savePhoneDefault, setSavePhoneDefault] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [digitalPaymentOpen, setDigitalPaymentOpen] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [paymentDetailsSaved, setPaymentDetailsSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const initialScrollDoneRef = useRef(false);

  const [draft, setDraft] = useState(() => {
    const base = createDefaultDeliveryPaymentDraft();
    const contact = normalizeLocalPhone(
      session?.deliveryPhone || getDefaultDeliveryPhone() || user?.phone || '',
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

  const companyAsStore = useMemo(() => {
    if (!session?.company) return null;
    return {
      paymentSettings: session.company.paymentSettings || {},
      enabledPaymentMethods: enabledMethods,
    };
  }, [session?.company, enabledMethods]);

  const paymentComplete = useMemo(() => {
    if (!draft.paymentMethod) return false;
    if (isSimplePaymentMethod(draft.paymentMethod)) return true;
    if (isDigitalPaymentMethod(draft.paymentMethod)) {
      return paymentDetailsSaved && validateDeliveryPaymentDraft(draft, session?.company).valid;
    }
    return false;
  }, [draft, paymentDetailsSaved, session?.company]);

  const addressComplete = Boolean(address.trim());
  const phoneComplete = isValidLocalPhone(phone);
  const checkoutReady = paymentComplete && addressComplete && phoneComplete;

  const scrollToPayment = useCallback(() => {
    scrollToCheckoutTarget(DELIVERY_SCROLL_TARGETS.payment);
  }, []);

  const scrollToAddress = useCallback(() => {
    scrollToCheckoutTarget(DELIVERY_SCROLL_TARGETS.address);
  }, []);

  const scrollToPhone = useCallback(() => {
    scrollToCheckoutTarget(DELIVERY_SCROLL_TARGETS.phone);
  }, []);

  const scrollToSubmit = useCallback(() => {
    scrollToCheckoutTarget(DELIVERY_SCROLL_TARGETS.submit);
  }, []);

  useEffect(() => {
    if (!session?.company || initialScrollDoneRef.current) return;
    initialScrollDoneRef.current = true;
    window.setTimeout(() => {
      scrollToCheckoutTarget(DELIVERY_SCROLL_TARGETS.invoice);
    }, 280);
  }, [session?.company]);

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
    if (isSimplePaymentMethod(method)) {
      setPaymentDetailsSaved(true);
      scrollToAddress();
    } else if (isDigitalPaymentMethod(method)) {
      setPaymentDetailsSaved(false);
      setDigitalPaymentOpen(true);
    } else {
      setPaymentDetailsSaved(false);
    }
  };

  const handleDigitalSave = () => {
    const validation = validateDeliveryPaymentDraft(draft, session.company);
    if (!validation.valid) {
      setValidationErrors({ general: validation.message });
      toast(validation.message, 'error');
      return;
    }
    setValidationErrors({});
    setPaymentDetailsSaved(true);
    setDigitalPaymentOpen(false);
    scrollToAddress();
  };

  const handleAddressBlur = () => {
    if (address.trim() && phoneComplete) {
      scrollToSubmit();
    } else if (address.trim()) {
      scrollToPhone();
    }
  };

  const handlePhoneChange = (val) => {
    setPhone(val);
    setFieldErrors((prev) => ({ ...prev, phone: undefined }));
    syncDetailsToSession(address, val);
    if (isValidLocalPhone(val)) {
      handleDraftChange({ transferContactNumber: normalizeLocalPhone(val) });
      window.setTimeout(scrollToSubmit, 120);
    }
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

  const validateBeforeSubmit = () => {
    if (!paymentComplete) {
      const msg = 'يرجى إكمال طريقة الدفع';
      setSubmitError(msg);
      toast(msg, 'error');
      scrollToPayment();
      return false;
    }
    if (!address.trim()) {
      const msg = 'يرجى إدخال عنوان التوصيل';
      setFieldErrors({ address: msg });
      toast(msg, 'error');
      scrollToAddress();
      return false;
    }
    if (!isValidLocalPhone(phone)) {
      const msg = 'يرجى إدخال رقم تواصل صحيح';
      setFieldErrors({ phone: msg });
      toast(msg, 'error');
      scrollToPhone();
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validateBeforeSubmit()) return;

    updateDeliveryDetails({
      deliveryAddress: address.trim(),
      deliveryPhone: normalizeLocalPhone(phone),
    });

    const mergedDraft = {
      ...draft,
      paymentNotes: [draft.paymentNotes, driverNote.trim()].filter(Boolean).join('\n'),
    };

    const sessionWithContact = {
      ...session,
      deliveryAddress: address.trim(),
      deliveryPhone: normalizeLocalPhone(phone),
    };

    const paymentValidation = validateDeliveryPaymentDraft(mergedDraft, session.company);
    if (!paymentValidation.valid) {
      setValidationErrors({ general: paymentValidation.message });
      setSubmitError(paymentValidation.message);
      toast(paymentValidation.message, 'error');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    const finish = (queuedOffline) => {
      const phoneToRemember = mergedDraft.transferContactNumber || sessionWithContact.deliveryPhone;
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
        contactNumber: sessionWithContact.deliveryPhone || mergedDraft.transferContactNumber || '',
        paymentMethod: mergedDraft.paymentMethod,
        paymentNotes: mergedDraft.paymentNotes || '',
        paymentProof: mergedDraft.transferProofUrl || '',
        transferInformation: {
          senderName: mergedDraft.transferSenderName || '',
          contactNumber: mergedDraft.transferContactNumber || sessionWithContact.deliveryPhone || '',
          referenceNumber: mergedDraft.transferReferenceNumber || '',
          note: mergedDraft.transferNote || '',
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

      await submitDeliveryPayment(sessionWithContact, mergedDraft, {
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

  const companyName = session.company.nameAr || session.company.name;
  const storeLabel = storeCount === 1 ? 'متجر' : storeCount === 2 ? 'متجران' : 'متاجر';
  const digitalPaymentTitle = draft.paymentMethod
    ? (getDisplayLabel(draft.paymentMethod) || getPaymentMethodLabel(draft.paymentMethod))
    : 'بيانات الدفع';

  return (
    <CheckoutPageShell
      title="إتمام طلب الدلفري"
      subtitle={null}
      pageClassName="checkout-page--review checkout-page--delivery-confirm"
      titleClassName="checkout-page__titles--review"
      backTo="/"
      aboveBottomNav={false}
      showStepIndicator={false}
      footer={(
        <CheckoutFixedBar
          className="checkout-fixed-bar--review"
          label="إتمام طلب الدلفري"
          icon={Truck}
          onClick={handleSubmit}
          loading={submitting}
          disabled={!checkoutReady}
          hint={submitError}
        />
      )}
    >
      <div className="dc-page">
        <header className="dc-hero">
          <DeliveryCompanyLogo company={session.company} size="lg" />
          <h2 className="dc-hero__name">{companyName}</h2>
          <p className="dc-hero__stores">
            {storeCount}
            {' '}
            {storeLabel}
          </p>
        </header>

        <section className="cr-section dc-invoice-section" aria-labelledby="dc-invoice-title">
          <h2 id="dc-invoice-title" className="cr-section__title">فاتورة التوصيل النهائية</h2>
          <div className="dc-invoice-card">
            <div className="dc-invoice-card__row">
              <span>رسوم التوصيل</span>
              <strong>{formatPrice(feeBreakdown.total, feeBreakdown.currency)}</strong>
            </div>
            <button
              type="button"
              className="dc-invoice-card__review"
              onClick={() => setInvoiceModalOpen(true)}
            >
              مراجعة الفاتورة
            </button>
          </div>
        </section>

        <CheckoutPaymentOptions
          value={draft.paymentMethod}
          enabledMethods={enabledMethods}
          store={companyAsStore}
          draft={draft}
          paymentDetailsSaved={paymentDetailsSaved}
          onSelect={handlePaymentSelect}
          onEditDigital={() => setDigitalPaymentOpen(true)}
          errors={validationErrors}
          titleId={DELIVERY_SCROLL_TARGETS.payment}
        />

        <section className="cr-section dc-section" aria-labelledby="dc-address-title">
          <h2 id="dc-address-title" className="cr-section__title">أدخل العنوان</h2>
          <label className="dc-field">
            <textarea
              className={`dc-field__textarea${fieldErrors.address ? ' dc-field__textarea--error' : ''}`}
              value={address}
              onChange={(e) => {
                const next = e.target.value;
                setAddress(next);
                setFieldErrors((prev) => ({ ...prev, address: undefined }));
                syncDetailsToSession(next, phone);
              }}
              onBlur={handleAddressBlur}
              placeholder={ADDRESS_PLACEHOLDER}
              rows={3}
              dir="rtl"
            />
            {fieldErrors.address && (
              <em className="dc-field__error">{fieldErrors.address}</em>
            )}
            <label className="dc-field__check">
              <input
                type="checkbox"
                checked={saveAddressDefault}
                onChange={(e) => setSaveAddressDefault(e.target.checked)}
              />
              <span>استخدم هذا العنوان في المرات القادمة</span>
            </label>
          </label>
        </section>

        <section className="cr-section dc-section" aria-labelledby="dc-phone-title">
          <h2 id="dc-phone-title" className="cr-section__title">أدخل رقم الهاتف</h2>
          <div className="dc-field">
            <PalestinianPhoneInput
              value={phone}
              onValueChange={handlePhoneChange}
              showHint
            />
            {fieldErrors.phone && (
              <em className="dc-field__error">{fieldErrors.phone}</em>
            )}
            <label className="dc-field__check">
              <input
                type="checkbox"
                checked={savePhoneDefault}
                onChange={(e) => setSavePhoneDefault(e.target.checked)}
              />
              <span>استخدم هذا الرقم في المرات القادمة</span>
            </label>
          </div>
        </section>

        <section className="cr-section dc-section dc-note-section">
          {!showDriverNote ? (
            <button
              type="button"
              className="dc-note-toggle"
              onClick={() => setShowDriverNote(true)}
            >
              <Plus size={16} />
              إضافة ملاحظة
            </button>
          ) : (
            <div className="dc-note-panel">
              <div className="dc-note-panel__head">
                <span>ملاحظة للسائق (اختياري)</span>
                <button
                  type="button"
                  className="dc-note-panel__close"
                  onClick={() => {
                    setShowDriverNote(false);
                    setDriverNote('');
                  }}
                  aria-label="إغلاق"
                >
                  <X size={16} />
                </button>
              </div>
              <textarea
                className="dc-field__textarea"
                value={driverNote}
                onChange={(e) => setDriverNote(e.target.value)}
                placeholder={DRIVER_NOTE_PLACEHOLDER}
                rows={2}
                dir="rtl"
              />
            </div>
          )}
        </section>

        <div id={DELIVERY_SCROLL_TARGETS.submit} className="dc-submit-anchor">
          <button
            type="button"
            className="delivery-page__cancel"
            onClick={handleCancelDelivery}
          >
            إلغاء طلب التوصيل
          </button>
        </div>
      </div>

      <DeliveryInvoiceReviewModal
        open={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        feeBreakdown={feeBreakdown}
        orders={session.orders || []}
      />

      <CheckoutResponsiveDialog
        open={digitalPaymentOpen}
        title={digitalPaymentTitle}
        onClose={() => setDigitalPaymentOpen(false)}
        footer={(
          <>
            <button
              type="button"
              className="cr-dialog__btn cr-dialog__btn--ghost"
              onClick={() => setDigitalPaymentOpen(false)}
            >
              إلغاء
            </button>
            <button
              type="button"
              className="cr-dialog__btn cr-dialog__btn--primary"
              onClick={handleDigitalSave}
            >
              حفظ
            </button>
          </>
        )}
      >
        <div className="cr-digital-dialog">
          <DigitalPaymentPanel
            store={companyAsStore}
            activeMethod={draft.paymentMethod}
            draft={draft}
            onChange={handleDraftChange}
            errors={validationErrors}
          />
        </div>
      </CheckoutResponsiveDialog>
    </CheckoutPageShell>
  );
}
