import React from 'react';
import {
  MapPin, Store, Truck, Check, Circle,
} from 'lucide-react';
import {
  DELIVERY_METHODS,
  getDeliveryMethodOptionsForStore,
  DELIVERY_METHOD_OPTIONS,
  getReceivingMethodNote,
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
  [DELIVERY_METHODS.DELIVERY]: 'أريد دلفري',
};

/** Platform guidance for delivery options that are not store-configured. */
const PLATFORM_DELIVERY_NOTES = {
  [DELIVERY_METHODS.DELIVERY]: 'اختر الدلفري لإضافة الطلب للرحلة، ثم أكمل طلب الديلفري بشكل منفصل.',
};

function getDisplayLabel(methodId) {
  return DISPLAY_LABELS[methodId] || methodId;
}

function resolveStoreNote(store, option) {
  if (option.id === DELIVERY_METHODS.DELIVERY) {
    return PLATFORM_DELIVERY_NOTES[DELIVERY_METHODS.DELIVERY];
  }
  if (option.storeNote) return option.storeNote;
  if (!store || !option.receivingKey) return '';
  return getReceivingMethodNote(store, option.receivingKey);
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
          const storeNote = resolveStoreNote(store, option);

          return (
            <div
              key={option.id}
              className={[
                'cr-delivery-card',
                selected && 'cr-delivery-card--selected',
              ].filter(Boolean).join(' ')}
            >
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                className="cr-delivery-card__head"
                onClick={() => onSelect(option.id)}
              >
                <span className="cr-delivery-card__icon" aria-hidden>
                  <Icon size={18} strokeWidth={2} />
                </span>
                <span className="cr-delivery-card__label">{getDisplayLabel(option.id)}</span>
                <span className="cr-delivery-card__indicator" aria-hidden>
                  {selected ? <Check size={16} strokeWidth={2.5} /> : <Circle size={16} strokeWidth={1.5} />}
                </span>
              </button>

              {storeNote && (
                <StoreDeliveryNote
                  note={storeNote}
                  className="cr-store-note--in-card"
                  showLabel={option.id !== DELIVERY_METHODS.DELIVERY}
                />
              )}

              {selected && option.id === DELIVERY_METHODS.NEARBY && draft.locationDetails?.trim() && (
                <div className="cr-delivery-card__customer cr-option-detail--enter">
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
                <div className="cr-delivery-card__customer cr-option-detail--enter">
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
