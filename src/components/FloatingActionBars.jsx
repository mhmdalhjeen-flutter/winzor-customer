import React from 'react';
import { useLocation } from 'react-router-dom';
import CartSummaryBar from './cart/CartSummaryBar';
import DeliveryConfirmBar from './delivery/DeliveryConfirmBar';
import ModificationNeededBar from './orders/ModificationNeededBar';
import useCartSummary from '../hooks/useCartSummary';
import { useDeliverySession } from '../context/DeliverySessionContext';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../lib/queryClient';
import { fetchMyActiveOrders } from '../services/orderService';
import { needsModification } from '../utils/orderStatus';
import '../styles/floatingActionBars.css';

/**
 * Renders cart + delivery confirmation + modification chips above bottom nav.
 */
export default function FloatingActionBars({ hidden = false }) {
  const location = useLocation();
  const { data: cartStats } = useCartSummary();
  const { showConfirmBar } = useDeliverySession();

  const onCartPage = location.pathname === '/cart';
  const onCheckoutPage = location.pathname.startsWith('/checkout');
  const onDeliveryPage = location.pathname.startsWith('/delivery');
  const onModifyPage = /\/orders\/[^/]+\/(modify|replace)$/.test(location.pathname);
  const onModificationsListPage = location.pathname === '/orders/modifications';
  const onReplacementStorePage = /^\/(?:store|stores)\/[^/]+$/.test(location.pathname)
    && new URLSearchParams(location.search).has('replaceFor');

  const { data: orders = [] } = useQuery({
    queryKey: queryKeys.myOrders,
    queryFn: fetchMyActiveOrders,
    staleTime: 20 * 1000,
  });

  const cartVisible = !hidden
    && !onCartPage
    && !onCheckoutPage
    && !onReplacementStorePage
    && cartStats
    && !cartStats.isEmpty
    && cartStats.itemCount > 0;

  const deliveryVisible = !hidden
    && showConfirmBar
    && !onDeliveryPage
    && !onCheckoutPage;

  const modificationVisible = !hidden
    && !onModifyPage
    && !onModificationsListPage
    && !onReplacementStorePage
    && !onCheckoutPage
    && orders.some(needsModification);

  const visibleCount = [cartVisible, deliveryVisible, modificationVisible].filter(Boolean).length;

  if (visibleCount === 0) return null;

  const layoutClass = visibleCount > 2
    ? ' floating-action-bars--multi'
    : visibleCount > 1
      ? ' floating-action-bars--dual'
      : '';

  return (
    <div
      className={`floating-action-bars${layoutClass}`}
      aria-live="polite"
    >
      {modificationVisible && (
        <ModificationNeededBar hidden={hidden} orders={orders} />
      )}
      {cartVisible && <CartSummaryBar hidden={hidden} />}
      {deliveryVisible && <DeliveryConfirmBar hidden={hidden} />}
    </div>
  );
}
