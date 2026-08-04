import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { History, Loader2 } from 'lucide-react';
import { queryKeys } from '../lib/queryClient';
import { fetchMyActiveOrders, fetchMyOrderHistory } from '../services/orderService';
import { mergeOrders, getOrderId, navigateToOrder } from '../utils/orderHelpers';
import { useOrderStatusPolling } from '../hooks/useOrderStatusPolling';
import OrderHistoryCard from '../components/orders/OrderHistoryCard';
import OrdersWorkflowNav from '../components/orders/OrdersWorkflowNav';
import '../styles/orders.css';

export default function OrderHistory() {
  const navigate = useNavigate();
  useOrderStatusPolling(true);

  const {
    data: orders = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: [...queryKeys.myOrderHistory, 'all'],
    queryFn: async () => {
      const [active, history] = await Promise.all([
        fetchMyActiveOrders(),
        fetchMyOrderHistory(),
      ]);
      return mergeOrders(active, history);
    },
    staleTime: 30 * 1000,
  });

  const openOrder = (order) => {
    const id = getOrderId(order);
    if (id) navigateToOrder(navigate, id);
  };

  return (
    <div className="orders-page text-right" dir="rtl">
      <header className="orders-workflow-header">
        <div className="orders-workflow-header__main">
          <h1 className="orders-workflow-header__title">
            <History size={24} className="text-primary" />
            الطلبات السابقة
          </h1>
          <p className="orders-workflow-header__subtitle">
            جميع طلباتك في مكان واحد
          </p>
        </div>
        <OrdersWorkflowNav current="history" />
      </header>

      {isLoading && (
        <div className="orders-loading">
          <Loader2 className="animate-spin text-primary" size={28} />
        </div>
      )}

      {isError && (
        <div className="orders-error">
          <p>تعذّر تحميل الطلبات</p>
          <button
            type="button"
            className="orders-page__retry-btn"
            onClick={() => refetch()}
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {!isLoading && !isError && orders.length === 0 && (
        <div className="orders-empty">
          <History size={44} className="orders-empty__icon" />
          <p>لا توجد طلبات بعد</p>
          <p className="orders-empty__hint">أضف منتجات للسلة ثم أكّد طلبك</p>
          <button
            type="button"
            className="orders-empty__cta"
            onClick={() => navigate('/cart')}
          >
            فتح السلة
          </button>
        </div>
      )}

      {!isLoading && !isError && orders.length > 0 && (
        <div className="orders-list">
          {orders.map((order) => (
            <OrderHistoryCard
              key={getOrderId(order)}
              order={order}
              mode="history"
              onClick={() => openOrder(order)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
