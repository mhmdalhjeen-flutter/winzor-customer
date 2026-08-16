import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Loader2 } from 'lucide-react';
import { queryKeys } from '../lib/queryClient';
import { fetchOrderById } from '../services/orderService';
import { useOrderStatusPolling } from '../hooks/useOrderStatusPolling';
import { needsModification } from '../utils/orderStatus';
import OrderInvoiceDetails from '../components/orders/OrderInvoiceDetails';
import OrderCurrentStatusDisplay from '../components/orders/OrderCurrentStatusDisplay';
import { recordRecentlyViewed } from '../utils/recentlyViewed';
import '../styles/orders.css';

export default function OrderDetails() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  useOrderStatusPolling(true, 30000);

  const {
    data: order,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.orderDetail(orderId),
    queryFn: async () => {
      const data = await fetchOrderById(orderId);
      if (data?._id || data?.id) {
        recordRecentlyViewed({
          type: 'order',
          id: data._id || data.id,
          title: data.storeName || data.containerName || 'طلب',
        });
      }
      return data;
    },
    enabled: Boolean(orderId),
    staleTime: 20 * 1000,
  });

  return (
    <div className="order-details-page text-right" dir="rtl">
      <header className="order-details-page__header">
        <button type="button" className="orders-page__back" onClick={() => navigate(-1)}>
          <ArrowRight size={14} />
          رجوع
        </button>
        <div className="order-details-page__title-row">
          <h1 className="orders-page__title">تفاصيل الطلب</h1>
          {order && <OrderCurrentStatusDisplay order={order} variant="badge" />}
        </div>
      </header>

      {isLoading && (
        <div className="orders-loading">
          <Loader2 className="animate-spin text-primary" size={28} />
        </div>
      )}

      {isError && (
        <div className="orders-error">
          <p>تعذّر تحميل تفاصيل الطلب</p>
          <button
            type="button"
            className="orders-page__action-btn orders-page__action-btn--primary mt-3"
            onClick={() => refetch()}
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {!isLoading && !isError && order && (
        <>
          {needsModification(order) && (
            <div className="order-details-mod-banner">
              <div className="order-details-mod-banner__text">
                <strong>هذا الطلب يحتاج تعديلاً</strong>
                <p>{order.modificationRequest?.message || 'يرجى تعديل الطلب للمتابعة'}</p>
              </div>
              <button
                type="button"
                className="order-details-mod-banner__cta"
                onClick={() => navigate(`/orders/${orderId}/modify`)}
              >
                تعديل الطلب
              </button>
            </div>
          )}
          <OrderInvoiceDetails
            order={order}
            showTimeline={false}
            orderId={orderId}
            onOrderUpdated={(updated) => {
              if (updated) {
                queryClient.setQueryData(queryKeys.orderDetail(orderId), updated);
              }
              queryClient.invalidateQueries({ queryKey: queryKeys.myOrders });
              queryClient.invalidateQueries({ queryKey: queryKeys.myOrderHistory });
              if ((updated?.legacyStatus || updated?.status) === 'cancelled') {
                navigate('/orders-delivery', { replace: true });
              }
            }}
          />
        </>
      )}
    </div>
  );
}
