import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, History, Truck, CloudOff } from 'lucide-react';
import { useCheckout } from '../../context/CheckoutContext';
import OrderVerificationDialog from '../../components/orders/OrderVerificationDialog';
import '../../styles/checkout.css';

export default function CheckoutPending() {
  const navigate = useNavigate();
  const { submitResult, clearCheckout } = useCheckout();
  const [showCodes, setShowCodes] = React.useState(false);

  useEffect(() => {
    if (!submitResult) {
      navigate('/cart', { replace: true });
    }
  }, [submitResult, navigate]);

  if (!submitResult) return null;

  const {
    message,
    verificationCodes = [],
    addedToDeliverySession,
    deliveryCompanyName,
    queuedOffline,
  } = submitResult;

  const handleViewHistory = () => {
    clearCheckout();
    navigate('/orders-delivery?tab=history');
  };

  return (
    <>
      <div className="checkout-page checkout-page--success" dir="rtl">
        <motion.div
          className="checkout-success"
          initial={{ opacity: 0, scale: 0.94, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
        >
          <div className={`checkout-success__icon${queuedOffline ? ' checkout-success__icon--offline' : ''}`}>
            {queuedOffline
              ? <CloudOff size={48} strokeWidth={2} />
              : <CheckCircle2 size={48} strokeWidth={2} />}
          </div>

          <h1 className="checkout-success__title">
            {queuedOffline ? 'تم حفظ طلبك' : 'تم إرسال طلبك بنجاح'}
          </h1>

          <p className="checkout-success__message">{message}</p>

          {addedToDeliverySession && (
            <div className="checkout-pending__delivery-hint">
              <Truck size={16} />
              <div>
                <strong>
                  {queuedOffline
                    ? 'سيتم إرفاق الطلب برحلة التوصيل بعد الإرسال'
                    : 'تمت إضافة طلبك لرحلة التوصيل'}
                </strong>
                <p>
                  {deliveryCompanyName
                    ? `سيُجمَع مع طلبات أخرى عبر ${deliveryCompanyName}. يمكنك تأكيد رحلة التوصيل ودفع رسومها لاحقاً.`
                    : 'سيُجمَع مع طلبات التوصيل الأخرى. يمكنك تأكيد رحلة التوصيل ودفع رسومها لاحقاً.'}
                </p>
              </div>
            </div>
          )}

          {verificationCodes.length > 0 && (
            <button
              type="button"
              className="checkout-success__codes-btn"
              onClick={() => setShowCodes(true)}
            >
              عرض رمز التحقق
            </button>
          )}

          <button
            type="button"
            className="checkout-success__primary"
            onClick={handleViewHistory}
          >
            <History size={20} />
            طلباتي السابقة
          </button>
        </motion.div>
      </div>

      <OrderVerificationDialog
        open={showCodes}
        codes={verificationCodes}
        onClose={() => setShowCodes(false)}
      />
    </>
  );
}
