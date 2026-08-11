import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, Truck, CloudOff, ShieldCheck, Copy, ShoppingBag } from 'lucide-react';
import { useCheckout } from '../../context/CheckoutContext';
import { useToast } from '../../shared/Toast';
import CheckoutPendingInvoice from '../../components/checkout/CheckoutPendingInvoice';
import '../../styles/checkout.css';

function VerificationCodeBlock({ entry, onCopy }) {
  return (
    <div className="checkout-pending__code-block">
      {entry.label && (
        <p className="checkout-pending__code-label">{entry.label}</p>
      )}
      <div className="checkout-pending__code-row">
        <p className="checkout-pending__code-value">{entry.code}</p>
        <button
          type="button"
          className="checkout-pending__code-copy"
          onClick={() => onCopy(entry.code)}
          aria-label="نسخ رمز التحقق"
        >
          <Copy size={16} />
        </button>
      </div>
    </div>
  );
}

export default function CheckoutPending() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { submitResult, clearCheckout } = useCheckout();

  useEffect(() => {
    if (!submitResult) {
      navigate('/cart', { replace: true });
      return;
    }
    if ((submitResult.remainingOrdersCount || 0) <= 0) {
      navigate('/', { replace: true });
    }
  }, [submitResult, navigate]);

  if (!submitResult || (submitResult.remainingOrdersCount || 0) <= 0) return null;

  const {
    message,
    verificationCodes = [],
    confirmedInvoices = [],
    grandTotal = 0,
    remainingOrdersCount = 0,
    addedToDeliverySession,
    deliveryCompanyName,
    queuedOffline,
  } = submitResult;

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      toast('تم نسخ الرمز', 'success');
    } catch {
      toast('تعذّر النسخ', 'error');
    }
  };

  const handleContinueCheckout = () => {
    clearCheckout();
    navigate('/cart', { replace: true });
  };

  const remainingLabel = remainingOrdersCount === 1
    ? 'طلب واحد آخر'
    : `${remainingOrdersCount} طلبات أخرى`;

  return (
    <div className="checkout-page checkout-page--success checkout-page--no-bottom-nav" dir="rtl">
      <motion.div
        className="checkout-pending"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      >
        <div className={`checkout-success__icon${queuedOffline ? ' checkout-success__icon--offline' : ''}`}>
          {queuedOffline
            ? <CloudOff size={40} strokeWidth={2} />
            : <CheckCircle2 size={40} strokeWidth={2} />}
        </div>

        <h1 className="checkout-pending__title">
          {queuedOffline ? 'تم حفظ طلبك' : 'تم تأكيد الطلب'}
        </h1>

        <p className="checkout-pending__remaining">
          {message}
          {' '}
          <strong>
            لديك {remainingLabel} يحتاج إلى تأكيد.
          </strong>
        </p>

        {verificationCodes.length > 0 && (
          <section className="checkout-pending__verification" aria-label="رمز التحقق">
            <div className="checkout-pending__verification-head">
              <ShieldCheck size={20} strokeWidth={2.2} />
              <h2>رمز التحقق</h2>
            </div>
            <div className="checkout-pending__codes">
              {verificationCodes.map((entry) => (
                <VerificationCodeBlock
                  key={`${entry.label}-${entry.code}`}
                  entry={entry}
                  onCopy={copyCode}
                />
              ))}
            </div>
            <p className="checkout-pending__verification-note">
              قد يُطلب منك هذا الرمز للتحقق من أنك صاحب الطلب عند الاستلام أو التواصل مع المتجر.
              احتفظ به ولا تشاركه مع أحد.
            </p>
          </section>
        )}

        <CheckoutPendingInvoice invoices={confirmedInvoices} grandTotal={grandTotal} />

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

        <button
          type="button"
          className="checkout-success__primary"
          onClick={handleContinueCheckout}
        >
          <ShoppingBag size={20} />
          العودة لتأكيد الطلبات المتبقية
        </button>
      </motion.div>
    </div>
  );
}
