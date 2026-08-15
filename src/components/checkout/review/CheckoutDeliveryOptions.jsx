import React from 'react';
import {
  MapPin, Store, Truck, Check, Circle,
} from 'lucide-react';
import {
  DELIVERY_METHODS,
  getDeliveryMethodOptionsForStore,
  DELIVERY_METHOD_OPTIONS,
} from '../../../utils/checkoutConstants';
import StoreDeliveryNote from './StoreDeliveryNote';

const ICONS = {
  [DELIVERY_METHODS.NEARBY]: MapPin,
  [DELIVERY_METHODS.PICKUP]: Store,
  [DELIVERY_METHODS.DELIVERY]: Truck,
};

const DISPLAY_LABELS = {
  [DELIVERY_METHODS.NEARBY]: 'توصيل مجاني',
  [DELIVERY_METHODS.PICKUP]: 'سأستلم الطلب بنفسي',
  [DELIVERY_METHODS.DELIVERY]: 'أريد Delfry',
};

function getDisplayLabel(methodId) {
  return DISPLAY_LABELS[methodId] || methodId;
}

export default function CheckoutDeliveryOptions({
  value,
  store = null,
  draft,
  hasActiveSession = false,
  session = null,
  locationError = null,
  deliveryError = null,
  onSelect,
  onEditAddress,
  onChangeCompany,
}) {
  const options = store
    ? getDeliveryMethodOptionsForStore(store)
    : DELIVERY_METHOD_OPTIONS;

  if (!options.length) {
    return (
      <section className="cr-section cr-section--delivery" aria-labelledby="cr-delivery-title">
        <h2 id="cr-delivery-title" className="cr-section__title">اختر طريقة التوصيل</h2>
        <p className="cr-empty-note">لا توجد طرق توصيل متاحة لدى هذا المتجر حالياً.</p>
      </section>
    );
  }

  const companyName = session?.company?.nameAr || session?.company?.name || '';
  const delfrySelected = value === DELIVERY_METHODS.DELIVERY && hasActiveSession;

  return (
    <section className="cr-section cr-section--delivery" aria-labelledby="cr-delivery-title">
      <h2 id="cr-delivery-title" className="cr-section__title">اختر طريقة التوصيل</h2>

      <div className="cr-options" role="radiogroup" aria-label="طريقة التوصيل">
        {options.map((option) => {
          const Icon = ICONS[option.id] || MapPin;
          const selected = value === option.id;
          const storeNote = option.storeNote || '';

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
                <StoreDeliveryNote note={storeNote} />
              )}

              {selected && option.id === DELIVERY_METHODS.NEARBY && draft.locationDetails?.trim() && (
                <div className="cr-option-detail cr-option-detail--enter">
                  <div className="cr-summary">
                    <div className="cr-summary__row cr-summary__row--stack">
                      <span className="cr-summary__label">ملاحظة التوصيل</span>
                      <span className="cr-summary__value cr-summary__value--multiline cr-summary__value--customer">
                        {draft.locationDetails.trim()}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="cr-summary__edit"
                      onClick={onEditAddress}
                    >
                      تعديل
                    </button>
                  </div>
                  {locationError && (
                    <p className="cr-field-error" role="alert">{locationError}</p>
                  )}
                </div>
              )}

              {delfrySelected && option.id === DELIVERY_METHODS.DELIVERY && (
                <div className="cr-option-detail cr-option-detail--enter">
                  <div className="cr-summary">
                    <div className="cr-summary__row">
                      <span className="cr-summary__label">شركة التوصيل</span>
                      <span className="cr-summary__value">{companyName}</span>
                    </div>
                    <button
                      type="button"
                      className="cr-summary__edit"
                      onClick={onChangeCompany}
                    >
                      تغيير
                    </button>
                  </div>
                  {deliveryError && (
                    <p className="cr-field-error" role="alert">{deliveryError}</p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export { getDisplayLabel };
