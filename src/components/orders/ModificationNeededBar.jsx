import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { needsModification } from '../../utils/orderStatus';
import '../../styles/modificationNeededBar.css';

export default function ModificationNeededBar({ hidden = false, orders = [] }) {
  const navigate = useNavigate();

  const modificationOrders = orders.filter(needsModification);
  const count = modificationOrders.length;

  if (hidden || count === 0) return null;

  const title = count === 1
    ? 'طلبات تحتاج تعديل'
    : `${count} طلبات تحتاج تعديل`;

  const handleClick = () => {
    navigate('/orders/modifications');
  };

  return (
    <button
      type="button"
      className="modification-needed-bar"
      onClick={handleClick}
      aria-label={title}
    >
      <span className="modification-needed-bar__icon-wrap">
        <AlertCircle size={20} strokeWidth={2.2} />
      </span>
      <span className="modification-needed-bar__text">
        <strong className="modification-needed-bar__title">{title}</strong>
        <span className="modification-needed-bar__lines">
          <span className="modification-needed-bar__line">
            {count === 1 ? 'اضغط لعرض الطلب وتعديله' : 'اضغط لاختيار أي طلب وتعديله'}
          </span>
        </span>
      </span>
      <span className="modification-needed-bar__chevron" aria-hidden>‹</span>
    </button>
  );
}
