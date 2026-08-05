import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Truck } from 'lucide-react';
import { useDeliverySession, isCollectingDeliverySession } from '../../context/DeliverySessionContext';
import DeliverySummaryCard from '../../components/delivery/DeliverySummaryCard';
import DeliveryTripConfirmDialog from '../../components/delivery/DeliveryTripConfirmDialog';
import CheckoutPageShell from '../../components/checkout/CheckoutPageShell';
import CheckoutFixedBar from '../../components/checkout/CheckoutFixedBar';
import '../../styles/delivery.css';

export default function DeliveryConfirm() {
  const navigate = useNavigate();
  const {
    session,
    confirmedOrderCount,
    storeCount,
    feeBreakdown,
    beginPaymentPhase,
  } = useDeliverySession();

  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);

  useEffect(() => {
    if (!isCollectingDeliverySession(session) || confirmedOrderCount === 0) {
      navigate('/', { replace: true });
    }
  }, [session, confirmedOrderCount, navigate]);

  const proceedToPayment = () => {
    beginPaymentPhase();
    navigate('/delivery/payment');
  };

  const handleConfirmPress = () => {
    setConfirmDialogOpen(true);
  };

  if (!session?.company) return null;

  const companyName = session.company.nameAr || session.company.name || '';

  return (
    <CheckoutPageShell
      title="تأكيد التوصيل"
      subtitle="راجع ملخص رحلة التوصيل قبل المتابعة للدفع"
      backTo="/"
      footer={(
        <CheckoutFixedBar
          label="تأكيد التوصيل"
          icon={CheckCircle2}
          onClick={handleConfirmPress}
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

      <DeliveryTripConfirmDialog
        open={confirmDialogOpen}
        companyName={companyName}
        storeCount={storeCount}
        orderCount={confirmedOrderCount}
        feeTotal={feeBreakdown?.total ?? 0}
        feeCurrency={feeBreakdown?.currency}
        onConfirm={() => {
          setConfirmDialogOpen(false);
          proceedToPayment();
        }}
        onReview={() => setConfirmDialogOpen(false)}
      />
    </CheckoutPageShell>
  );
}
