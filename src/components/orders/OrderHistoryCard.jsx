import { ChevronLeft, Hash, CalendarDays, Store, CircleDot } from 'lucide-react';
import { formatPrice } from '../../utils/currency';
import {
  getOrderStoreName,
  getOrderTotal,
  formatOrderDate,
  formatOrderDateTime,
  getOrderLastUpdate,
  summarizeOrderItems,
} from '../../utils/orderHelpers';
import { orderStatusGroup, orderStatusLabel } from '../../utils/orderStatus';
import OrderStatusBadge from './OrderStatusBadge';

function getDisplayDate(order, mode) {
  const group = orderStatusGroup(order.status);
  const isFinished = group === 'completed' || group === 'cancelled' || group === 'rejected';

  if (mode === 'pending') {
    return {
      label: 'تاريخ الطلب',
      value: formatOrderDate(order.createdAt),
    };
  }

  if (mode === 'history' || isFinished) {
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

export default function OrderHistoryCard({ order, onClick, mode = 'auto' }) {
  const storeName = getOrderStoreName(order);
  const { preview, itemCount } = summarizeOrderItems(order.items || []);
  const dateInfo = getDisplayDate(order, mode);
  const total = formatPrice(getOrderTotal(order), order.currency);
  const statusText = orderStatusLabel(order.status);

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
        {order.verificationCode && (
          <div className="order-card__field">
            <span className="order-card__field-label">
              <Hash size={12} />
              رقم التأكيد
            </span>
            <strong className="order-card__field-value" dir="ltr">{order.verificationCode}</strong>
          </div>
        )}
        <div className="order-card__field">
          <span className="order-card__field-label">
            <CircleDot size={12} />
            حالة الطلب
          </span>
          <strong className="order-card__field-value order-card__field-value--status">{statusText}</strong>
        </div>
        <div className="order-card__field order-card__field--wide">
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
          <span className="order-card__total-label">
            {mode === 'history' ? 'المبلغ النهائي' : 'إجمالي الطلب'}
          </span>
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
