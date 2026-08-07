import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { needsModification } from '../../utils/orderStatus';
import { getOrderId } from '../../utils/orderHelpers';
import '../../styles/modificationNeededBar.css';

export default function ModificationNeededBar({ hidden = false, orders = [] }) {
  const navigate = useNavigate();

  const modificationOrders = orders.filter(needsModification);
  const count = modificationOrders.length;
  const firstOrderId = count > 0 ? getOrderId(modificationOrders[0]) : null;

  if (hidden || count === 0 || !firstOrderId) return null;

  const handleClick = () => {
    navigate(`/orders/${firstOrderId}/modify`);
  };

  return (
    <button
      type="button"
      className="modification-needed-bar"
      onClick={handleClick}
      aria-label="طلب يحتاج إلى تعديل"
    >
      <span className="modification-needed-bar__icon-wrap">
        <AlertCircle size={20} strokeWidth={2.2} />
      </span>
      <span className="modification-needed-bar__text">
        <strong className="modification-needed-bar__title">طلب يحتاج إلى تعديل</strong>
        <span className="modification-needed-bar__lines">
          <span className="modification-needed-bar__line">
            {count > 1
              ? <>لديك <strong>{count}</strong> طلبات تحتاج تعديلاً</>
              : 'اضغط لتعديل الطلب والمتابعة'}
          </span>
        </span>
      </span>
      <span className="modification-needed-bar__chevron" aria-hidden>‹</span>
    </button>
  );
}
