import React, { memo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Truck } from 'lucide-react';
import { useDeliverySession } from '../../context/DeliverySessionContext';
import { formatPrice } from '../../utils/currency';
import useHasUnconfirmedCart from '../../hooks/useHasUnconfirmedCart';
import DeliveryPendingOrdersDialog from './DeliveryPendingOrdersDialog';
import '../../styles/deliveryBar.css';

function DeliveryConfirmBar({ hidden = false, cartVisible = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const hasUnconfirmedCart = useHasUnconfirmedCart({ enabled: !hidden });
  const { showConfirmBar, session, confirmedOrderCount, feeBreakdown } = useDeliverySession();
  const [pendingDialogOpen, setPendingDialogOpen] = React.useState(false);

  const onDeliveryPage = location.pathname.startsWith('/delivery');
  const onCheckoutPage = location.pathname.startsWith('/checkout');

  const show = !hidden
    && showConfirmBar
    && !onDeliveryPage
    && !onCheckoutPage;

  const goToConfirm = () => {
    navigate('/delivery/confirm');
  };

  const handlePress = () => {
    if (hasUnconfirmedCart) {
      setPendingDialogOpen(true);
      return;
    }
    goToConfirm();
  };

  if (!show) return null;

  const companyName = session?.company?.nameAr || session?.company?.name || 'التوصيل';

  return (
    <>
      <button
        type="button"
        className={`delivery-confirm-bar${cartVisible ? ' delivery-confirm-bar--stacked' : ''}`}
        onClick={handlePress}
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

      <DeliveryPendingOrdersDialog
        open={pendingDialogOpen}
        onContinue={() => {
          setPendingDialogOpen(false);
          goToConfirm();
        }}
        onCancel={() => setPendingDialogOpen(false)}
      />
    </>
  );
}

export default memo(DeliveryConfirmBar);
