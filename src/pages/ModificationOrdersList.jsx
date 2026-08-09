import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, Loader2 } from 'lucide-react';
import { queryKeys } from '../lib/queryClient';
import { fetchMyActiveOrders } from '../services/orderService';
import { needsModification } from '../utils/orderStatus';
import ModificationOrderCard from '../components/orders/ModificationOrderCard';
import '../styles/orders.css';
import '../styles/ordersAndDelivery.css';

export default function ModificationOrdersList() {
  const navigate = useNavigate();

  const { data: orders = [], isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.myOrders,
    queryFn: fetchMyActiveOrders,
    staleTime: 15 * 1000,
  });

  const modificationOrders = useMemo(
    () => orders.filter(needsModification),
    [orders],
  );

  return (
    <div className="orders-page modification-orders-page text-right" dir="rtl">
      <header className="orders-page__header">
        <button type="button" className="orders-page__back" onClick={() => navigate(-1)}>
          <ArrowRight size={14} />
          رجوع
        </button>
        <h1 className="orders-page__title">طلبات تحتاج تعديل</h1>
      </header>

      {isLoading && (
        <div className="orders-loading">
          <Loader2 className="animate-spin text-primary" size={28} />
        </div>
      )}

      {isError && (
        <div className="orders-error">
          <p>تعذّر تحميل الطلبات</p>
          <button type="button" className="orders-page__retry-btn" onClick={() => refetch()}>
            إعادة المحاولة
          </button>
        </div>
      )}

      {!isLoading && !isError && modificationOrders.length === 0 && (
        <div className="orders-empty">
          <AlertCircle size={44} className="orders-empty__icon" />
          <p>لا توجد طلبات تحتاج تعديلاً حالياً</p>
          <button
            type="button"
            className="orders-empty__cta"
            onClick={() => navigate('/orders-delivery')}
          >
            الطلبات والدلفري
          </button>
        </div>
      )}

      {!isLoading && !isError && modificationOrders.length > 0 && (
        <div className="modification-orders-list">
          {modificationOrders.map((order) => (
            <ModificationOrderCard
              key={order.id || order._id}
              order={order}
              onModify={(orderId) => navigate(`/orders/${orderId}/modify`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
