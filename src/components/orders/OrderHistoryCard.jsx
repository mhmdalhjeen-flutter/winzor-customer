import { ChevronLeft, Hash, CalendarDays, Store } from 'lucide-react';
import { formatPrice } from '../../utils/currency';
import {
  getOrderStoreName,
  getOrderTotal,
  formatOrderDate,
  formatOrderDateTime,
  getOrderLastUpdate,
  summarizeOrderItems,
} from '../../utils/orderHelpers';
import { orderStatusGroup } from '../../utils/orderStatus';
import OrderStatusBadge from './OrderStatusBadge';

function getDisplayDate(order) {
  const group = orderStatusGroup(order.status);
  const isFinished = group === 'completed' || group === 'cancelled' || group === 'rejected';
  if (isFinished) {
    return {
      label: 'تاريخ الإتمام',
      value: formatOrderDateTime(getOrderLastUpdate(order)),
    };
  }
  return {
    label: 'تاريخ الطلب',
    value: formatOrderDate(order.createdAt),
  };
}

export default function OrderHistoryCard({ order, onClick }) {
  const storeName = getOrderStoreName(order);
  const { preview, itemCount } = summarizeOrderItems(order.items || []);
  const dateInfo = getDisplayDate(order);
  const total = formatPrice(getOrderTotal(order), order.currency);

  return (
    <button type="button" className="order-card" onClick={onClick}>
      <div className="order-card__top">
        <div className="order-card__store-row">
          <span className="order-card__store-icon" aria-hidden>
            <Store size={14} />
          </span>
          <p className="order-card__store">{storeName}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <div className="order-card__grid">
        {order.orderNumber && (
          <div className="order-card__field">
            <span className="order-card__field-label">
              <Hash size={12} />
              رقم الطلب
            </span>
            <strong className="order-card__field-value">#{order.orderNumber}</strong>
          </div>
        )}
        <div className="order-card__field">
          <span className="order-card__field-label">
            <CalendarDays size={12} />
            {dateInfo.label}
          </span>
          <strong className="order-card__field-value">{dateInfo.value}</strong>
        </div>
      </div>

      {preview && preview !== '—' && (
        <p className="order-card__preview">
          {preview}
          {itemCount > 0 && <span className="order-card__preview-count"> · {itemCount} قطعة</span>}
        </p>
      )}

      <div className="order-card__footer">
        <div className="order-card__total-block">
          <span className="order-card__total-label">المبلغ</span>
          <p className="order-card__total">{total}</p>
        </div>
        <span className="order-card__view-invoice">
          عرض الفاتورة
          <ChevronLeft size={16} aria-hidden />
        </span>
      </div>
    </button>
  );
}
