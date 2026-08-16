import React from 'react';
import {
  Banknote, Users, Landmark, Smartphone, Wallet, Check, Circle,
} from 'lucide-react';
import {
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_METHODS,
  getPaymentMethodLabel,
} from '../../../utils/checkoutConstants';
import { getPaymentMethodStoreNote } from '../../../utils/storePaymentHelpers';
import StoreDeliveryNote from './StoreDeliveryNote';

const ICONS = {
  [PAYMENT_METHODS.CASH_ON_DELIVERY]: Banknote,
  [PAYMENT_METHODS.SELLER_AGREEMENT]: Users,
  [PAYMENT_METHODS.BANK_PALESTINE]: Landmark,
  [PAYMENT_METHODS.PALPAY]: Wallet,
  [PAYMENT_METHODS.JAWWAL_PAY]: Smartphone,
};

const DISPLAY_LABELS = {
  [PAYMENT_METHODS.SELLER_AGREEMENT]: 'التفاهم مع البائع',
};

function getDisplayLabel(methodId) {
  return DISPLAY_LABELS[methodId] || getPaymentMethodLabel(methodId);
}

function getDigitalPaymentSummary(draft) {
  if (draft.transferProofUrl || draft.transferProofPreview) {
    return 'تم رفع إيصال التحويل';
  }
  if (draft.transferReferenceNumber?.trim()) {
    return draft.transferReferenceNumber.trim();
  }
  if (draft.transferSenderName?.trim()) {
    return draft.transferSenderName.trim();
  }
  return '';
}

export default function CheckoutPaymentOptions({
  value,
  enabledMethods,
  disableDigital = false,
  loading = false,
  store = null,
  draft,
  paymentDetailsSaved = false,
  onSelect,
  onEditDigital,
  errors = {},
  titleId = 'cr-payment-title',
}) {
  const options = PAYMENT_METHOD_OPTIONS.filter((option) => {
    if (!option.available) return false;
    if (disableDigital && option.digital) return false;
    if (!enabledMethods?.length) return !loading;
    return enabledMethods.includes(option.id);
  });

  if (loading && !options.length) {
    return (
      <section className="cr-section" aria-labelledby={titleId}>
        <h2 id={titleId} className="cr-section__title">اختر طريقة الدفع</h2>
        <div className="cr-option-skeletons" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="cr-option-skeleton" aria-hidden />
          ))}
        </div>
      </section>
    );
  }

  if (!options.length) {
    return (
      <section className="cr-section" aria-labelledby={titleId}>
        <h2 id={titleId} className="cr-section__title">اختر طريقة الدفع</h2>
        <p className="cr-empty-note">لا توجد طرق دفع متاحة لدى المتجر حالياً.</p>
      </section>
    );
  }

  return (
    <section className="cr-section cr-section--payment" aria-labelledby={titleId}>
      <h2 id={titleId} className="cr-section__title">اختر طريقة الدفع</h2>

      <div className="cr-options" role="radiogroup" aria-label="طريقة الدفع">
        {options.map((option) => {
          const Icon = ICONS[option.id] || Banknote;
          const selected = value === option.id;
          const storeNote = getPaymentMethodStoreNote(store, option.id);
          const isDigital = option.digital;
          const showDigitalSummary = isDigital && selected && paymentDetailsSaved;
          const summary = showDigitalSummary ? getDigitalPaymentSummary(draft) : '';

          return (
            <div key={option.id} className="cr-option-wrap">
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                className={[
                  'cr-option',
                  selected && 'cr-option--selected',
                ].filter(Boolean).join(' ')}
                onClick={() => onSelect(option.id)}
              >
                <span className="cr-option__icon" aria-hidden>
                  <Icon size={18} strokeWidth={2} />
                </span>
                <span className="cr-option__text">
                  <span className="cr-option__label">{getDisplayLabel(option.id)}</span>
                </span>
                <span className="cr-option__indicator" aria-hidden>
                  {selected ? <Check size={16} strokeWidth={2.5} /> : <Circle size={16} strokeWidth={1.5} />}
                </span>
              </button>

              {storeNote && (
                <StoreDeliveryNote note={storeNote} className="cr-store-note--below-option" />
              )}

              {selected && isDigital && showDigitalSummary && (
                <div className="cr-option-detail cr-option-detail--enter">
                  <div className="cr-summary">
                    <div className="cr-summary__row">
                      <span className="cr-summary__label">طريقة الدفع</span>
                      <span className="cr-summary__value">{getDisplayLabel(option.id)}</span>
                    </div>
                    {summary && (
                      <div className="cr-summary__row">
                        <span className="cr-summary__label">بيانات الدفع</span>
                        <span className="cr-summary__value">{summary}</span>
                      </div>
                    )}
                    <button
                      type="button"
                      className="cr-summary__edit"
                      onClick={onEditDigital}
                    >
                      مراجعة البيانات
                    </button>
                  </div>
                </div>
              )}

              {selected && isDigital && !paymentDetailsSaved && (
                <div className="cr-option-detail cr-option-detail--enter">
                  <p className="cr-option-detail__hint">
                    أكمل بيانات الدفع للمتابعة
                  </p>
                  <button
                    type="button"
                    className="cr-option-detail__action"
                    onClick={onEditDigital}
                  >
                    إدخال بيانات الدفع
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {errors.general && (
        <p className="cr-field-error" role="alert">{errors.general}</p>
      )}
    </section>
  );
}

export { getDisplayLabel, getDigitalPaymentSummary };
