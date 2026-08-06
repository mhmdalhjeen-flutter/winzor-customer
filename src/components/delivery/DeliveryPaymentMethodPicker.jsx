import React from 'react';
import {
  Banknote, Users, Landmark, Smartphone, Wallet, Check,
} from 'lucide-react';
import { PAYMENT_METHOD_OPTIONS, PAYMENT_METHODS } from '../../utils/checkoutConstants';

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

export default function DeliveryPaymentMethodPicker({
  value,
  onSelect,
  enabledMethods = [],
}) {
  const options = PAYMENT_METHOD_OPTIONS.filter((o) => enabledMethods.includes(o.id));

  if (!options.length) {
    return (
      <p className="delivery-payment-page__empty-methods">
        لا توجد طرق دفع متاحة لدى شركة التوصيل حالياً.
      </p>
    );
  }

  return (
    <ul className="checkout-picker-list" role="listbox" aria-label="طرق دفع التوصيل">
      {options.map((option) => {
        const Icon = ICONS[option.id] || Banknote;
        const selected = value === option.id;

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
