import { Hash, Store } from 'lucide-react';
import { formatPrice } from '../../utils/currency';
import { getOrderId, getOrderStoreName } from '../../utils/orderHelpers';
import {
  getUnavailableItemsFromOrder,
  summarizeUnavailableItems,
  getReplacementBudget,
  getModificationStatusLabel,
} from '../../utils/modificationHelpers';

export default function ModificationOrderCard({ order, onModify }) {
  const orderId = getOrderId(order);
  const unavailableItems = getUnavailableItemsFromOrder(order);
  const budget = getReplacementBudget(order, unavailableItems);

  return (
    <article className="modification-order-card">
      <div className="modification-order-card__head">
        <div className="modification-order-card__store-row">
          <Store size={14} aria-hidden />
          <strong>{getOrderStoreName(order)}</strong>
        </div>
        {order.verificationCode ? (
          <span className="modification-order-card__number" dir="ltr">
            <Hash size={11} aria-hidden />
            {order.verificationCode}
          </span>
        ) : null}
      </div>

      <p className="modification-order-card__summary">
        {summarizeUnavailableItems(unavailableItems)}
      </p>

      <div className="modification-order-card__meta">
        <span>المبلغ المتاح للاستبدال: {formatPrice(budget, order.currency)}</span>
        <span className="modification-order-card__status">{getModificationStatusLabel(order)}</span>
      </div>

      <button
        type="button"
        className="modification-order-card__action"
        onClick={() => onModify(orderId)}
      >
        تعديل الطلب
      </button>
    </article>
  );
}
