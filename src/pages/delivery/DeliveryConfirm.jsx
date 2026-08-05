import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, MapPin, Phone, Truck } from 'lucide-react';
import { useDeliverySession, isCollectingDeliverySession } from '../../context/DeliverySessionContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../shared/Toast';
import DeliverySummaryCard from '../../components/delivery/DeliverySummaryCard';
import DeliveryTripConfirmDialog from '../../components/delivery/DeliveryTripConfirmDialog';
import CheckoutPageShell from '../../components/checkout/CheckoutPageShell';
import CheckoutFixedBar from '../../components/checkout/CheckoutFixedBar';
import PalestinianPhoneInput from '../../components/PalestinianPhoneInput';
import {
  getDefaultDeliveryAddress,
  getDefaultDeliveryPhone,
  setDefaultDeliveryAddress,
  setDefaultDeliveryPhone,
} from '../../utils/deliveryDefaultsStorage';
import { isValidLocalPhone, normalizeLocalPhone } from '../../utils/phoneValidation';
import api from '../../api/axios';
import '../../styles/delivery.css';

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
    beginPaymentPhase,
    updateDeliveryDetails,
    clearSession,
  } = useDeliverySession();

  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [address, setAddress] = useState(() => resolveInitialAddress(session, user));
  const [phone, setPhone] = useState(() => resolveInitialPhone(session, user));
  const [saveAddressDefault, setSaveAddressDefault] = useState(false);
  const [savePhoneDefault, setSavePhoneDefault] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!isCollectingDeliverySession(session) || confirmedOrderCount === 0) {
      navigate('/', { replace: true });
    }
  }, [session, confirmedOrderCount, navigate]);

  // Prefill once when the session loads (do not re-run on every keystroke sync).
  useEffect(() => {
    if (!session?.sessionId) return;
    setAddress((prev) => prev || resolveInitialAddress(session, user));
    setPhone((prev) => prev || resolveInitialPhone(session, user));
  }, [session?.sessionId, user?.address, user?.phone]);

  const hasSavedAddress = Boolean(getDefaultDeliveryAddress() || user?.address);
  const hasSavedPhone = Boolean(getDefaultDeliveryPhone() || user?.phone);

  const syncDetailsToSession = (nextAddress, nextPhone) => {
    updateDeliveryDetails({
      deliveryAddress: nextAddress,
      deliveryPhone: normalizeLocalPhone(nextPhone),
    });
  };

  const validate = () => {
    const errors = {};
    if (!address.trim()) {
      errors.address = 'يرجى إدخال عنوان التوصيل';
    }
    if (!isValidLocalPhone(phone)) {
      errors.phone = 'يرجى إدخال رقم تواصل صحيح';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      toast(Object.values(errors)[0], 'error');
      return false;
    }
    return true;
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

  const proceedToPayment = async () => {
    updateDeliveryDetails({
      deliveryAddress: address.trim(),
      deliveryPhone: normalizeLocalPhone(phone),
    });
    await persistDefaults();
    beginPaymentPhase();
    navigate('/delivery/payment');
  };

  const handleConfirmPress = () => {
    if (!validate()) return;
    setConfirmDialogOpen(true);
  };

  const handleCancelDelivery = () => {
    if (!window.confirm('إلغاء طلب التوصيل المعلّق؟ لن يتم حذف طلبات المتاجر.')) return;
    clearSession();
    navigate('/', { replace: true });
  };

  if (!session?.company) return null;

  const companyName = session.company.nameAr || session.company.name || '';

  return (
    <CheckoutPageShell
      title="تأكيد التوصيل"
      subtitle="راجع ملخص رحلة التوصيل قبل المتابعة للدفع"
      backTo="/"
      footerInline
      footer={(
        <CheckoutFixedBar
          label="تأكيد التوصيل"
          icon={CheckCircle2}
          onClick={handleConfirmPress}
        />
      )}
    >
      <div className="delivery-page">
        <div className="delivery-page__notice">
          <Truck size={18} />
          <p>
            أنت تؤكد رسوم التوصيل لشركة الدلفري — هذا منفصل تماماً عن مدفوعات المتاجر.
          </p>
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
              <span>
                {hasSavedAddress
                  ? 'حفظ هذا العنوان كافتراضي (استبدال الحالي)'
                  : 'حفظ هذا العنوان كافتراضي'}
              </span>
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
              <span>
                {hasSavedPhone
                  ? 'حفظ هذا الرقم كافتراضي (استبدال الحالي)'
                  : 'حفظ هذا الرقم كافتراضي'}
              </span>
            </label>
          </div>
        </section>

        <button
          type="button"
          className="delivery-page__cancel"
          onClick={handleCancelDelivery}
        >
          إلغاء طلب التوصيل
        </button>
      </div>

      <DeliveryTripConfirmDialog
        open={confirmDialogOpen}
        companyName={companyName}
        storeCount={storeCount}
        orderCount={confirmedOrderCount}
        feeTotal={feeBreakdown?.total ?? 0}
        feeCurrency={feeBreakdown?.currency}
        onConfirm={() => {
          setConfirmDialogOpen(false);
          proceedToPayment();
        }}
        onReview={() => setConfirmDialogOpen(false)}
      />
    </CheckoutPageShell>
  );
}
