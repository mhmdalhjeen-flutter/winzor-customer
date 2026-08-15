import React from 'react';
import {
  MapPin, Store, Truck, Check, Circle,
} from 'lucide-react';
import {
  DELIVERY_METHODS,
  getDeliveryMethodOptionsForStore,
  DELIVERY_METHOD_OPTIONS,
} from '../../../utils/checkoutConstants';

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
  onSelectCompany,
  onChangeCompany,
}) {
  const options = store
    ? getDeliveryMethodOptionsForStore(store)
    : DELIVERY_METHOD_OPTIONS;

  if (!options.length) {
    return (
      <section className="cr-section" aria-labelledby="cr-delivery-title">
        <h2 id="cr-delivery-title" className="cr-section__title">اختر طريقة التوصيل</h2>
        <p className="cr-empty-note">لا توجد طرق توصيل متاحة لدى هذا المتجر حالياً.</p>
      </section>
    );
  }

  const companyName = session?.company?.nameAr || session?.company?.name || '';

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
                  {selected && storeNote && option.id !== DELIVERY_METHODS.DELIVERY && (
                    <span className="cr-option__note">{storeNote}</span>
                  )}
                </span>
                <span className="cr-option__indicator" aria-hidden>
                  {selected ? <Check size={16} strokeWidth={2.5} /> : <Circle size={16} strokeWidth={1.5} />}
                </span>
              </button>

              {selected && option.id === DELIVERY_METHODS.NEARBY && (
                <div className="cr-option-detail cr-option-detail--enter">
                  {draft.locationDetails?.trim() ? (
                    <div className="cr-summary">
                      <div className="cr-summary__row cr-summary__row--stack">
                        <span className="cr-summary__label">ملاحظة التوصيل</span>
                        <span className="cr-summary__value cr-summary__value--multiline">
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
                  ) : (
                    <button
                      type="button"
                      className="cr-option-detail__action"
                      onClick={onEditAddress}
                    >
                      إضافة عنوان التوصيل
                    </button>
                  )}
                  {locationError && (
                    <p className="cr-field-error" role="alert">{locationError}</p>
                  )}
                </div>
              )}

              {selected && option.id === DELIVERY_METHODS.DELIVERY && (
                <div className="cr-option-detail cr-option-detail--enter">
                  {storeNote && (
                    <p className="cr-option__note cr-option__note--block">{storeNote}</p>
                  )}
                  {hasActiveSession && companyName ? (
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
                  ) : (
                    <button
                      type="button"
                      className="cr-option-detail__action"
                      onClick={onSelectCompany}
                    >
                      اختر شركة التوصيل
                    </button>
                  )}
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
