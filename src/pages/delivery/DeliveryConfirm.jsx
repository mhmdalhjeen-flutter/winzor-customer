import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Truck } from 'lucide-react';
import { useDeliverySession } from '../../context/DeliverySessionContext';
import useCartSummary from '../../hooks/useCartSummary';
import DeliverySummaryCard from '../../components/delivery/DeliverySummaryCard';
import DeliveryPendingOrdersDialog from '../../components/delivery/DeliveryPendingOrdersDialog';
import CheckoutPageShell from '../../components/checkout/CheckoutPageShell';
import CheckoutFixedBar from '../../components/checkout/CheckoutFixedBar';
import '../../styles/delivery.css';

export default function DeliveryConfirm() {
  const navigate = useNavigate();
  const { data: cartStats } = useCartSummary();
  const {
    session,
    confirmedOrderCount,
    storeCount,
    feeBreakdown,
    beginPaymentPhase,
  } = useDeliverySession();

  const [pendingDialogOpen, setPendingDialogOpen] = useState(false);

  useEffect(() => {
    if (!session?.company || confirmedOrderCount === 0 || session?.submitted) {
      navigate('/', { replace: true });
    }
  }, [session, confirmedOrderCount, navigate]);

  const hasUnconfirmedCart = useMemo(
    () => Boolean(cartStats && !cartStats.isEmpty && cartStats.storeCount > 0),
    [cartStats],
  );

  const proceedToPayment = () => {
    beginPaymentPhase();
    navigate('/delivery/payment');
  };

  const handleConfirm = () => {
    if (hasUnconfirmedCart) {
      setPendingDialogOpen(true);
      return;
    }
    proceedToPayment();
  };

  if (!session?.company) return null;

  return (
    <CheckoutPageShell
      title="تأكيد الدلفري"
      subtitle="راجع ملخص رحلة التوصيل قبل المتابعة للدفع"
      backTo="/"
      footer={(
        <CheckoutFixedBar
          label="تأكيد الدلفري والمتابعة للدفع"
          icon={CheckCircle2}
          onClick={handleConfirm}
        />
      )}
    >
      <div className="delivery-page">
        <div className="delivery-page__notice">
          <Truck size={18} />
          <p>
            أنت تؤكد رسوم التوصيل لشركة الدلفري — هذا منفصل تماماً عن مدفوعات المتاجر.
          </p>
        </div>

        <DeliverySummaryCard
          session={session}
          feeBreakdown={feeBreakdown}
          storeCount={storeCount}
          orderCount={confirmedOrderCount}
        />
      </div>

      <DeliveryPendingOrdersDialog
        open={pendingDialogOpen}
        onContinue={() => {
          setPendingDialogOpen(false);
          proceedToPayment();
        }}
        onCancel={() => setPendingDialogOpen(false)}
      />
    </CheckoutPageShell>
  );
}
