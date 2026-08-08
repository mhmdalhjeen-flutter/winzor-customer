import React, { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { CheckCircle2, Home, Truck } from 'lucide-react';
import { useDeliverySession } from '../../context/DeliverySessionContext';
import { formatPrice } from '../../utils/currency';
import '../../styles/delivery.css';

export default function DeliverySuccess() {
  const navigate = useNavigate();
  const location = useLocation();
  const { clearSession } = useDeliverySession();

  const state = location.state || {};
  const companyName = state.companyName || 'شركة التوصيل';
  const orderCount = state.orderCount || 0;
  const totalFee = state.totalFee ?? 0;
  const queuedOffline = Boolean(state.queuedOffline);

  useEffect(() => {
    if (!state.companyName) {
      navigate('/', { replace: true });
      return;
    }
    clearSession();
  }, [state.companyName, navigate, clearSession]);

  if (!state.companyName) return null;

  const handleGoHome = () => {
    navigate('/');
  };

  return (
    <div className="delivery-page delivery-page--success" dir="rtl">
      <div className="delivery-success">
        <div className="delivery-success__icon">
          <CheckCircle2 size={48} strokeWidth={2} />
        </div>

        <h1 className="delivery-success__title">
          {queuedOffline ? 'تم حفظ طلب التوصيل' : 'تم إنشاء طلب التوصيل بنجاح'}
        </h1>

        <div className="delivery-success__card">
          <div className="delivery-success__row">
            <Truck size={16} />
            <span>{companyName}</span>
          </div>
          <div className="delivery-success__row">
            <span>عدد طلبات التوصيل</span>
            <strong>{orderCount}</strong>
          </div>
          <div className="delivery-success__row delivery-success__row--total">
            <span>رسوم التوصيل</span>
            <strong>{formatPrice(totalFee, 'ILS')}</strong>
          </div>
        </div>

        <p className="delivery-success__message">
          {queuedOffline ? (
            <>
              تم حفظ بيانات التوصيل والدفع على جهازك، وسيتم إرسالها تلقائياً
              عند عودة الإنترنت بعد إرسال طلبات المتاجر المرتبطة بها.
              يمكنك متابعتها من &quot;طلبات بانتظار عودة الإنترنت&quot;.
            </>
          ) : (
            <>
              تم إنشاء طلب التوصيل بنجاح.
              {' '}
              ستستلم شركة الدلفري الطلب بعد موافقة جميع المتاجر
              على الطلبات المضمنة في هذه الرحلة.
              قد لا يظهر السائق فوراً — وهذا طبيعي حتى تتم مراجعة الطلبات من المتاجر.
            </>
          )}
        </p>

        <button type="button" className="delivery-success__primary" onClick={handleGoHome}>
          <Home size={18} />
          العودة للرئيسية
        </button>
      </div>
    </div>
  );
}
