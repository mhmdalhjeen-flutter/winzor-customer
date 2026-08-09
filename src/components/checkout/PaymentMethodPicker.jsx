import React from 'react';
import {
  Banknote, Users, Landmark, Smartphone, Wallet, Check,
} from 'lucide-react';
import { PAYMENT_METHOD_OPTIONS, PAYMENT_METHODS } from '../../utils/checkoutConstants';
import { getPaymentMethodStoreNote } from '../../utils/storePaymentHelpers';

const ICONS = {
  [PAYMENT_METHODS.CASH_ON_DELIVERY]: Banknote,
  [PAYMENT_METHODS.SELLER_AGREEMENT]: Users,
  [PAYMENT_METHODS.BANK_PALESTINE]: Landmark,
  [PAYMENT_METHODS.PALPAY]: Wallet,
  [PAYMENT_METHODS.JAWWAL_PAY]: Smartphone,
};

const ICON_TONES = {
  [PAYMENT_METHODS.CASH_ON_DELIVERY]: 'cash',
  [PAYMENT_METHODS.SELLER_AGREEMENT]: 'agreement',
  [PAYMENT_METHODS.BANK_PALESTINE]: 'bank',
  [PAYMENT_METHODS.PALPAY]: 'palpay',
  [PAYMENT_METHODS.JAWWAL_PAY]: 'jawwal',
};

/**
 * Only methods the store actually accepts are listed. A method the customer
 * cannot choose is not worth showing, so nothing is rendered greyed out.
 *
 * @param {{
 *   value: string, onSelect: Function, enabledMethods?: string[]|null,
 *   disableDigital?: boolean, loading?: boolean, store?: object|null,
 * }} props `enabledMethods` of null means the configuration is not known yet.
 */
export default function PaymentMethodPicker({
  value,
  onSelect,
  enabledMethods = null,
  disableDigital = false,
  loading = false,
  store = null,
}) {
  const options = PAYMENT_METHOD_OPTIONS.filter((option) => {
    if (!option.available) return false;
    // Paying several stores at once rules out per-store transfers.
    if (disableDigital && option.digital) return false;
    if (!enabledMethods) return true;
    return enabledMethods.includes(option.id);
  });

  if (loading && !options.length) {
    return (
      <ul className="checkout-picker-list checkout-picker-list--loading" aria-busy="true">
        {[0, 1, 2].map((row) => (
          <li key={row} className="checkout-picker-skeleton" aria-hidden />
        ))}
      </ul>
    );
  }

  if (!options.length) {
    return (
      <p className="checkout-picker-empty">لا توجد طرق دفع متاحة لدى المتجر حالياً.</p>
    );
  }

  return (
    <ul className="checkout-picker-list" role="listbox" aria-label="طريقة الدفع">
      {options.map((option) => {
        const Icon = ICONS[option.id] || Banknote;
        const selected = value === option.id;
        const storeNote = getPaymentMethodStoreNote(store, option.id);

        return (
          <li key={option.id}>
            <button
              type="button"
              role="option"
              aria-selected={selected}
              className={[
                'checkout-picker-item',
                selected && 'checkout-picker-item--selected',
              ].filter(Boolean).join(' ')}
              onClick={() => onSelect(option.id)}
            >
              <span className={`checkout-picker-item__icon checkout-picker-item__icon--${ICON_TONES[option.id] || 'cash'}`}>
                <Icon size={20} strokeWidth={2.2} />
              </span>
              <span className="checkout-picker-item__text">
                <span className="checkout-picker-item__label">{option.label}</span>
                <span className="checkout-picker-item__desc">{option.description}</span>
                {storeNote && (
                  <span className="checkout-picker-item__store-note">{storeNote}</span>
                )}
              </span>
              {selected && (
                <span className="checkout-picker-item__check" aria-hidden>
                  <Check size={16} strokeWidth={3} />
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
