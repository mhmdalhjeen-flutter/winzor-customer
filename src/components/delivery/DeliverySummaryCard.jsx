import React, { memo } from 'react';
import { Truck, Store, Package, Coins, Phone } from 'lucide-react';
import { formatPrice } from '../../utils/currency';
import DeliveryFeeBreakdown from './DeliveryFeeBreakdown';

function DeliverySummaryCard({ session, feeBreakdown, storeCount, orderCount }) {
  const company = session?.company;
  if (!company) return null;

  const displayName = company.nameAr || company.name;

  return (
    <article className="delivery-summary-card">
      <header className="delivery-summary-card__head">
        <span className="delivery-summary-card__icon" aria-hidden>
          <Truck size={20} strokeWidth={2.3} />
        </span>
        <div className="delivery-summary-card__head-text">
          <p className="delivery-summary-card__eyebrow">ملخص رحلة التوصيل</p>
          <h2 className="delivery-summary-card__company">{displayName}</h2>
          {company.phone && (
            <span className="delivery-summary-card__phone">
              <Phone size={12} />
              {company.phone}
            </span>
          )}
        </div>
      </header>

      <div className="delivery-summary-card__stats">
        <div className="delivery-summary-card__stat">
          <Truck size={15} />
          <span>
            شركة التوصيل:
            {' '}
            <strong>{displayName}</strong>
          </span>
        </div>
        <div className="delivery-summary-card__stat">
          <Store size={15} />
          <span>
            عدد المتاجر:
            {' '}
            <strong>{storeCount}</strong>
          </span>
        </div>
        <div className="delivery-summary-card__stat">
          <Package size={15} />
          <span>
            عدد الطلبات:
            {' '}
            <strong>{orderCount}</strong>
          </span>
        </div>
        <div className="delivery-summary-card__stat">
          <Coins size={15} />
          <span>
            رسوم التوصيل:
            {' '}
            <strong>{formatPrice(feeBreakdown?.total, feeBreakdown?.currency)}</strong>
          </span>
        </div>
      </div>

      {(session.orders || []).length > 0 && (
        <ul className="delivery-summary-card__orders" aria-label="الطلبات المضمنة">
          {session.orders.map((order, index) => (
            <li key={order.orderId || `${order.storeId}-${index}`}>
              {order.storeName || `متجر ${index + 1}`}
            </li>
          ))}
        </ul>
      )}

      <DeliveryFeeBreakdown breakdown={feeBreakdown} />

      <footer className="delivery-summary-card__footer">
        <Coins size={16} />
        <span>الرسوم النهائية للتوصيل</span>
        <strong>{formatPrice(feeBreakdown.total, feeBreakdown.currency)}</strong>
      </footer>

      <p className="delivery-summary-card__hint">
        يمكنك إضافة المزيد من الطلبات قبل تأكيد رحلة التوصيل.
      </p>
    </article>
  );
}

export default memo(DeliverySummaryCard);
