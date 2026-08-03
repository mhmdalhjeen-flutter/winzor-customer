import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Truck } from 'lucide-react';
import { useDeliverySession } from '../../context/DeliverySessionContext';
import { formatPrice } from '../../utils/currency';
import '../../styles/deliveryBar.css';

export default function DeliveryConfirmBar({ hidden = false, cartVisible = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { showConfirmBar, session, confirmedOrderCount, feeBreakdown } = useDeliverySession();

  const onDeliveryPage = location.pathname.startsWith('/delivery');
  const onCheckoutPage = location.pathname.startsWith('/checkout');

  const show = !hidden
    && showConfirmBar
    && !onDeliveryPage
    && !onCheckoutPage;

  if (!show) return null;

  const companyName = session?.company?.nameAr || session?.company?.name || 'التوصيل';

  return (
    <button
      type="button"
      className={`delivery-confirm-bar${cartVisible ? ' delivery-confirm-bar--stacked' : ''}`}
      onClick={() => navigate('/delivery/confirm')}
      aria-label="تأكيد الدلفري"
    >
      <span className="delivery-confirm-bar__icon-wrap">
        <Truck size={20} strokeWidth={2.2} />
      </span>
      <span className="delivery-confirm-bar__text">
        <strong className="delivery-confirm-bar__title">تأكيد الدلفري</strong>
        <span className="delivery-confirm-bar__lines">
          <span className="delivery-confirm-bar__line">
            {companyName}
          </span>
          <span className="delivery-confirm-bar__line">
            طلبات التوصيل: <strong>{confirmedOrderCount}</strong>
          </span>
          <span className="delivery-confirm-bar__line delivery-confirm-bar__line--total">
            رسوم التوصيل: <strong>{formatPrice(feeBreakdown.total, feeBreakdown.currency)}</strong>
          </span>
        </span>
      </span>
      <span className="delivery-confirm-bar__chevron" aria-hidden>‹</span>
    </button>
  );
}
