import React from 'react';
import { MapPin, Store, Truck, Check } from 'lucide-react';
import {
  DELIVERY_METHOD_OPTIONS,
  DELIVERY_METHODS,
  getDeliveryMethodOptionsForStore,
} from '../../utils/checkoutConstants';

const ICONS = {
  [DELIVERY_METHODS.NEARBY]: MapPin,
  [DELIVERY_METHODS.PICKUP]: Store,
  [DELIVERY_METHODS.DELIVERY]: Truck,
};

export default function DeliveryMethodPicker({ value, onSelect, store = null }) {
  const options = store
    ? getDeliveryMethodOptionsForStore(store)
    : DELIVERY_METHOD_OPTIONS;

  if (!options.length) {
    return (
      <p className="checkout-picker-empty">
        لا توجد طرق استلام متاحة لدى هذا المتجر حالياً.
      </p>
    );
  }

  return (
    <ul className="checkout-picker-list" role="listbox" aria-label="طريقة الاستلام">
      {options.map((option) => {
        const Icon = ICONS[option.id] || MapPin;
        const selected = value === option.id;
        const disabled = !option.available;

        return (
          <li key={option.id}>
            <button
              type="button"
              role="option"
              aria-selected={selected}
              disabled={disabled}
              className={[
                'checkout-picker-item',
                selected && 'checkout-picker-item--selected',
                disabled && 'checkout-picker-item--disabled',
              ].filter(Boolean).join(' ')}
              onClick={() => !disabled && onSelect(option.id)}
            >
              <span className="checkout-picker-item__icon">
                <Icon size={20} strokeWidth={2.2} />
              </span>
              <span className="checkout-picker-item__text">
                <span className="checkout-picker-item__label">{option.label}</span>
                <span className="checkout-picker-item__desc">{option.description}</span>
                {option.storeNote && (
                  <span className="checkout-picker-item__store-note">{option.storeNote}</span>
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
