import React, { memo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { useDeliverySession } from '../../context/DeliverySessionContext';
import DeliveryCompanyLogo from './DeliveryCompanyLogo';
import MultiStoreInfoModal from './MultiStoreInfoModal';
import '../../styles/deliveryBar.css';

function DeliveryConfirmBar({ hidden = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { showConfirmBar, session } = useDeliverySession();
  const [infoOpen, setInfoOpen] = useState(false);

  const onDeliveryPage = location.pathname.startsWith('/delivery');
  const onCheckoutPage = location.pathname.startsWith('/checkout');

  const show = !hidden
    && showConfirmBar
    && !onDeliveryPage
    && !onCheckoutPage;

  if (!show) return null;

  const companyName = session?.company?.nameAr || session?.company?.name || 'شركة التوصيل';

  return (
    <>
      <div className="delivery-confirm-bar-wrap">
        <div className="delivery-confirm-bar-card">
          <button
            type="button"
            className="delivery-confirm-bar"
            onClick={() => navigate('/delivery/confirm')}
            aria-label="إتمام طلب الدلفري"
          >
            <DeliveryCompanyLogo company={session?.company} size="md" />
            <span className="delivery-confirm-bar__text">
              <strong className="delivery-confirm-bar__title">إتمام طلب الدلفري</strong>
              <span className="delivery-confirm-bar__company">{companyName}</span>
            </span>
            <span className="delivery-confirm-bar__chevron" aria-hidden>
              <ChevronLeft size={18} strokeWidth={2.5} />
            </span>
          </button>

          <button
            type="button"
            className="delivery-confirm-bar__info"
            onClick={(e) => {
              e.stopPropagation();
              setInfoOpen(true);
            }}
            aria-label="معلومات الطلب من عدة متاجر"
          >
            <span className="delivery-confirm-bar__info-dot" aria-hidden />
            <span className="delivery-confirm-bar__info-text">
              يمكنك طلب من عدة متاجر مع سائق واحد ...
              {' '}
              <em>المزيد ›</em>
            </span>
          </button>
        </div>
      </div>

      <MultiStoreInfoModal open={infoOpen} onClose={() => setInfoOpen(false)} />
    </>
  );
}

export default memo(DeliveryConfirmBar);
