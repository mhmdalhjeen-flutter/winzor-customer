import React, { memo } from 'react';
import { formatPrice } from '../../utils/currency';

function DeliveryFeeBreakdown({ breakdown, compact = false }) {
  if (!breakdown?.lines?.length) return null;

  return (
    <div className={`delivery-fee-breakdown${compact ? ' delivery-fee-breakdown--compact' : ''}`}>
      <h4 className="delivery-fee-breakdown__title">تفصيل رسوم التوصيل</h4>
      <ul className="delivery-fee-breakdown__list">
        {breakdown.lines.map((line) => (
          <li key={line.index} className="delivery-fee-breakdown__row">
            <span className="delivery-fee-breakdown__label">{line.label}</span>
            <span className={`delivery-fee-breakdown__amount${line.isExtra ? ' delivery-fee-breakdown__amount--extra' : ''}`}>
              {line.isExtra ? '+' : ''}
              {formatPrice(line.amount, breakdown.currency)}
            </span>
          </li>
        ))}
      </ul>
      <div className="delivery-fee-breakdown__total">
        <span>إجمالي رسوم التوصيل</span>
        <strong>{formatPrice(breakdown.total, breakdown.currency)}</strong>
      </div>
    </div>
  );
}

export default memo(DeliveryFeeBreakdown);
