import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Loader2, Package } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { queryKeys } from '../lib/queryClient';
import { fetchMyActiveOrders, cancelOrder } from '../services/orderService';
import { getOrderId, navigateToOrder } from '../utils/orderHelpers';
import { needsModification } from '../utils/orderStatus';
import { useOrderStatusPolling } from '../hooks/useOrderStatusPolling';
import OrderHistoryCard from '../components/orders/OrderHistoryCard';
import OrdersWorkflowNav from '../components/orders/OrdersWorkflowNav';
import '../styles/orders.css';

export default function ActiveOrders() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  useOrderStatusPolling(true);

  const { data: orders = [], isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.myOrders,
    queryFn: fetchMyActiveOrders,
    staleTime: 20 * 1000,
  });

  const handleCancel = async (orderId) => {
    if (!window.confirm('إلغاء هذا الطلب؟')) return;
    try {
      await cancelOrder(orderId);
      await qc.invalidateQueries({ queryKey: queryKeys.myOrders });
      await qc.invalidateQueries({ queryKey: queryKeys.myOrderHistory });
    } catch (err) {
      alert(err.response?.data?.message || 'تعذّر الإلغاء');
    }
  };

  return (
    <div className="orders-page text-right" dir="rtl">
      <header className="orders-workflow-header">
        <div className="orders-workflow-header__main">
          <h1 className="orders-workflow-header__title">
            <ClipboardList size={24} className="text-primary" />
            الطلبات قيد الانتظار
          </h1>
          <p className="orders-workflow-header__subtitle">
            تظهر هنا حتى يتم التأكيد أو الرفض
          </p>
        </div>
        <OrdersWorkflowNav current="pending" />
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
          <Package size={44} className="orders-empty__icon" />
          <p>لا توجد طلبات قيد الانتظار</p>
          <p className="orders-empty__hint">أضف منتجات للسلة ثم أكّد الطلب</p>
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
          {orders.map((order) => {
            const id = getOrderId(order);
            const isPending = order.status === 'pending' || order.status === 'pending_review';
            const isMod = needsModification(order);
            const canCancel = isPending || isMod;
            return (
              <div key={id} className="orders-list__item">
                <OrderHistoryCard
                  order={order}
                  mode="pending"
                  onClick={() => navigateToOrder(navigate, id)}
                />
                {isMod && (
                  <button
                    type="button"
                    onClick={() => navigate(`/orders/${id}/modify`)}
                    className="orders-list__modify"
                  >
                    تعديل الطلب
                  </button>
                )}
                {canCancel && (
                  <button
                    type="button"
                    onClick={() => handleCancel(id)}
                    className="orders-list__cancel"
                  >
                    إلغاء الطلب
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
