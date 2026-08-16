import { useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Loader2, Package } from 'lucide-react';
import { queryKeys } from '../lib/queryClient';
import { fetchMyActiveOrders, fetchMyOrderHistory } from '../services/orderService';
import { fetchActiveDeliverySession } from '../services/deliverySessionService';
import { getOrderId, navigateToOrder } from '../utils/orderHelpers';
import { useOrderStatusPolling } from '../hooks/useOrderStatusPolling';
import CompactOrderCard from '../components/orders/CompactOrderCard';
import DeliveryJourneyPanel from '../components/orders/DeliveryJourneyPanel';
import '../styles/orders.css';
import '../styles/ordersAndDelivery.css';

const TABS = {
  active: { key: 'active', label: 'الطلبات المنتظرة' },
  history: { key: 'history', label: 'الطلبات السابقة' },
};

export default function OrdersAndDelivery() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'history' ? 'history' : 'active';

  useOrderStatusPolling(tab === 'active');

  const {
    data: activeOrders = [],
    isLoading: activeLoading,
    isError: activeError,
    refetch: refetchActive,
  } = useQuery({
    queryKey: queryKeys.myOrders,
    queryFn: fetchMyActiveOrders,
    staleTime: 15 * 1000,
    enabled: tab === 'active',
  });

  const {
    data: historyOrders = [],
    isLoading: historyLoading,
    isError: historyError,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: queryKeys.myOrderHistory,
    queryFn: fetchMyOrderHistory,
    staleTime: 30 * 1000,
    enabled: tab === 'history',
  });

  const { data: deliverySession } = useQuery({
    queryKey: queryKeys.activeDeliverySession,
    queryFn: fetchActiveDeliverySession,
    staleTime: 10 * 1000,
    refetchInterval: tab === 'active' ? 15000 : false,
    enabled: tab === 'active',
  });

  useEffect(() => {
    if (tab === 'active') {
      refetchActive().catch(() => {});
    }
  }, [tab, refetchActive]);

  const orders = tab === 'active' ? activeOrders : historyOrders;
  const isLoading = tab === 'active' ? activeLoading : historyLoading;
  const isError = tab === 'active' ? activeError : historyError;
  const refetch = tab === 'active' ? refetchActive : refetchHistory;

  const sortedOrders = useMemo(
    () => [...orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [orders],
  );

  const setTab = (nextTab) => {
    setSearchParams(nextTab === 'history' ? { tab: 'history' } : {}, { replace: true });
  };

  const openOrder = (order) => {
    navigateToOrder(navigate, getOrderId(order));
  };

  return (
    <div className="orders-delivery-page text-right" dir="rtl">
      <header className="orders-delivery-page__header">
        <h1 className="orders-delivery-page__title">الطلبات</h1>
      </header>

      <div className="orders-delivery-tabs" role="tablist" aria-label="تصفية الطلبات">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'active'}
          className={`orders-delivery-tabs__btn ${tab === 'active' ? 'is-active' : ''}`}
          onClick={() => setTab('active')}
        >
          {TABS.active.label}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          className={`orders-delivery-tabs__btn ${tab === 'history' ? 'is-active' : ''}`}
          onClick={() => setTab('history')}
        >
          {TABS.history.label}
        </button>
      </div>

      {tab === 'active' && deliverySession && (
        <DeliveryJourneyPanel session={deliverySession} />
      )}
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

      {!isLoading && !isError && sortedOrders.length === 0 && (
        <div className="orders-empty">
          <Package size={44} className="orders-empty__icon" />
          <p>{tab === 'active' ? 'لا توجد طلبات قيد الانتظار' : 'لا توجد طلبات سابقة'}</p>
          {tab === 'active' && (
            <button type="button" className="orders-empty__cta" onClick={() => navigate('/explore')}>
              تصفّح المتاجر
            </button>
          )}
        </div>
      )}

      {!isLoading && !isError && sortedOrders.length > 0 && (
        <div className="compact-orders-list">
          {sortedOrders.map((order) => (
            <CompactOrderCard
              key={getOrderId(order)}
              order={order}
              onClick={() => openOrder(order)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
