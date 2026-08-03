import React from 'react';
import { ChevronLeft } from 'lucide-react';

export default function CheckoutSelectorCard({
  title,
  value,
  placeholder = 'اضغط للاختيار',
  onPress,
  onEdit,
  icon: Icon,
  children,
}) {
  const hasValue = Boolean(value);

  return (
    <section className="checkout-selector-card">
      <div className="checkout-selector-card__head">
        <h3 className="checkout-selector-card__title">{title}</h3>
        {hasValue && onEdit && (
          <button type="button" className="checkout-selector-card__edit" onClick={onEdit}>
            تعديل
          </button>
        )}
      </div>

      <button
        type="button"
        className={`checkout-selector-card__trigger${hasValue ? ' checkout-selector-card__trigger--filled' : ''}`}
        onClick={onPress}
      >
        {Icon && (
          <span className="checkout-selector-card__icon" aria-hidden>
            <Icon size={18} strokeWidth={2.2} />
          </span>
        )}
        <span className="checkout-selector-card__value">
          {hasValue ? value : placeholder}
        </span>
        <ChevronLeft size={16} className="checkout-selector-card__chevron" aria-hidden />
      </button>

      {children}
    </section>
  );
}
