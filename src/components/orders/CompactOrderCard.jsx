import { ChevronLeft, Hash, Store } from 'lucide-react';
import { getOrderStoreName, getOrderId } from '../../utils/orderHelpers';
import OrderStatusBadge from './OrderStatusBadge';
import OrderContactButton from './OrderContactButton';

export default function CompactOrderCard({ order, onClick }) {
  const storeName = getOrderStoreName(order);
  const orderNumber = order?.orderNumber || getOrderId(order)?.slice(-6);

  return (
    <div className="compact-order-card-wrap">
      <button type="button" className="compact-order-card" onClick={onClick}>
        <div className="compact-order-card__main">
          <span className="compact-order-card__store-icon" aria-hidden>
            <Store size={14} />
          </span>
          <div className="compact-order-card__body">
            <strong className="compact-order-card__store">{storeName}</strong>
            <span className="compact-order-card__meta">
              <Hash size={11} aria-hidden />
              {orderNumber ? `#${orderNumber}` : '—'}
              {order.verificationCode && (
                <span className="compact-order-card__code"> · {order.verificationCode}</span>
              )}
            </span>
          </div>
        </div>
        <div className="compact-order-card__side">
          <OrderStatusBadge status={order.legacyStatus || order.status} className="compact-order-card__badge" />
          <ChevronLeft size={16} className="compact-order-card__chevron" aria-hidden />
        </div>
      </button>
      <OrderContactButton order={order} className="compact-order-card-wrap__contact" />
    </div>
  );
}
