import React from 'react';
import { Truck, Phone, Package, Pencil, Coins } from 'lucide-react';
import { formatPrice } from '../../utils/currency';
import { calculateDeliveryCost } from '../../utils/deliveryCompanies';

export default function DeliverySessionPanel({
  session,
  deliveryOrderCount,
  onChangeCompany,
  includeCurrentOrder = true,
}) {
  const company = session?.company;
  if (!company) return null;

  const displayName = company.nameAr || company.name;
  const projectedCount = includeCurrentOrder
    ? Math.max(deliveryOrderCount + 1, 1)
    : Math.max(deliveryOrderCount, 1);
  const projectedCost = calculateDeliveryCost(company, projectedCount);

  return (
    <div className="delivery-session-panel">
      <div className="delivery-session-panel__head">
        <span className="delivery-session-panel__icon" aria-hidden>
          <Truck size={16} strokeWidth={2.4} />
        </span>
        <div className="delivery-session-panel__titles">
          <span className="delivery-session-panel__label">شركة التوصيل</span>
          <strong className="delivery-session-panel__company">{displayName}</strong>
        </div>
        <button
          type="button"
          className="delivery-session-panel__edit"
          onClick={onChangeCompany}
        >
          <Pencil size={13} />
          تغيير
        </button>
      </div>

      <div className="delivery-session-panel__meta">
        <span className="delivery-session-panel__phone">
          <Phone size={12} />
          {company.phone}
        </span>
        {deliveryOrderCount > 0 && (
          <span className="delivery-session-panel__orders">
            <Package size={12} />
            {deliveryOrderCount} طلب{deliveryOrderCount === 1 ? '' : 'ات'} في الرحلة
          </span>
        )}
      </div>

      <div className="delivery-session-panel__cost">
        <Coins size={14} />
        <span>
          التكلفة التقديرية للرحلة:
          {' '}
          <strong>{formatPrice(projectedCost, company.currency)}</strong>
        </span>
      </div>

      <p className="delivery-session-panel__hint">
        سيُضاف هذا الطلب تلقائياً إلى رحلة التوصيل الحالية عند التأكيد.
      </p>
    </div>
  );
}
