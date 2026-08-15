import React from 'react';
import { Package } from 'lucide-react';
import { formatPrice } from '../../../utils/currency';
import { formatOrderLineMeta } from '../../../utils/purchaseMode';
import { getCartRowName, getCartRowImage } from '../../../utils/cartHelpers';

function ReviewItemRow({ row }) {
  const name = getCartRowName(row);
  const image = getCartRowImage(row);
  const purchaseMethod = row.purchaseMethod || 'quantity';
  const unitPrice = row.unitPrice ?? row.price ?? row.item?.price ?? row.item?.finalPrice ?? 0;
  const qty = row.quantity ?? row.qty ?? 1;
  const lineTotal = row.lineTotal ?? (
    purchaseMethod === 'price'
      ? (row.requestedAmount ?? unitPrice)
      : unitPrice * qty
  );
  const currency = row.item?.currency || 'ILS';

  const priceMeta = purchaseMethod === 'price'
    ? formatOrderLineMeta(row, currency)
    : `${formatPrice(unitPrice, currency)} × ${qty} = ${formatPrice(lineTotal, currency)}`;

  return (
    <div className="cr-item">
      <div className="cr-item__media">
        {image ? (
          <img src={image} alt="" loading="lazy" />
        ) : (
          <div className="cr-item__placeholder" aria-hidden>
            <Package size={14} />
          </div>
        )}
      </div>
      <div className="cr-item__body">
        <p className="cr-item__name">{name}</p>
        <p className="cr-item__meta">{priceMeta}</p>
      </div>
    </div>
  );
}

export default function CheckoutReviewItems({ containers, grandTotal }) {
  const allItems = containers.flatMap((c) => c.items || []);
  const subtotal = grandTotal ?? containers.reduce((sum, c) => sum + (c.total || 0), 0);

  return (
    <section className="cr-section cr-section--review" aria-labelledby="cr-review-title">
      <h2 id="cr-review-title" className="cr-section__title">مراجعة الطلب</h2>

      <div className="cr-items-card">
        {allItems.map((row, index) => (
          <React.Fragment key={`${row.item?._id || row.item?.id}-${row.itemType}-${index}`}>
            {index > 0 && <div className="cr-items-card__sep" aria-hidden />}
            <ReviewItemRow row={row} />
          </React.Fragment>
        ))}

        <div className="cr-invoice">
          <div className="cr-invoice__row">
            <span>المجموع الفرعي</span>
            <span>{formatPrice(subtotal, 'ILS')}</span>
          </div>
          <div className="cr-invoice__row">
            <span>التوصيل</span>
            <span className="cr-invoice__dash">—</span>
          </div>
          <div className="cr-invoice__divider" aria-hidden />
          <div className="cr-invoice__row cr-invoice__row--total">
            <span>المجموع الكلي</span>
            <strong>{formatPrice(subtotal, 'ILS')}</strong>
          </div>
        </div>
      </div>
    </section>
  );
}
