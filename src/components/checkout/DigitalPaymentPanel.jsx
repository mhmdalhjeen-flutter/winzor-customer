import React, { memo, useEffect } from 'react';
import {
  PAYMENT_METHODS,
  getPaymentMethodLabel,
} from '../../utils/checkoutConstants';
import { getStorePaymentInfo } from '../../utils/storePaymentHelpers';
import StorePaymentInfoCard from './StorePaymentInfoCard';
import TransferVerificationSection from './TransferVerificationSection';

const DIGITAL_METHODS = [
  PAYMENT_METHODS.BANK_PALESTINE,
  PAYMENT_METHODS.PALPAY,
  PAYMENT_METHODS.JAWWAL_PAY,
];

function usePreloadPaymentQrs(store) {
  useEffect(() => {
    if (!store) return;
    DIGITAL_METHODS.forEach((methodId) => {
      const url = getStorePaymentInfo(store, methodId)?.qrCodeUrl;
      if (!url) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
    });
  }, [store]);
}

function DigitalPaymentPanel({
  store,
  activeMethod,
  draft,
  onChange,
  errors,
  loading = false,
}) {
  usePreloadPaymentQrs(store);

  if (loading) {
    return (
      <div className="store-payment-info store-payment-info--empty">
        <p>جاري تحميل معلومات الدفع...</p>
      </div>
    );
  }

  return (
    <div className="checkout-digital-payment">
      <div className="checkout-digital-panels" aria-live="polite">
        {DIGITAL_METHODS.map((methodId) => {
          const isActive = methodId === activeMethod;
          const paymentInfo = getStorePaymentInfo(store, methodId);
          return (
            <div
              key={methodId}
              className={`checkout-digital-panels__panel${isActive ? ' checkout-digital-panels__panel--active' : ' checkout-digital-panels__panel--hidden'}`}
              aria-hidden={!isActive}
            >
              <StorePaymentInfoCard
                paymentInfo={paymentInfo}
                methodLabel={getPaymentMethodLabel(methodId)}
              />
            </div>
          );
        })}
      </div>

      <TransferVerificationSection
        draft={draft}
        onChange={onChange}
        errors={errors}
      />
    </div>
  );
}

export default memo(DigitalPaymentPanel);
