import React from 'react';
import { useLocation } from 'react-router-dom';
import CartSummaryBar from '../cart/CartSummaryBar';
import DeliveryConfirmBar from '../delivery/DeliveryConfirmBar';
import useCartSummary from '../../hooks/useCartSummary';
import { useDeliverySession } from '../../context/DeliverySessionContext';
import '../../styles/floatingActionBars.css';

/**
 * Renders cart + delivery confirmation chips side-by-side when both are active.
 */
export default function FloatingActionBars({ hidden = false }) {
  const location = useLocation();
  const { data: cartStats } = useCartSummary();
  const { showConfirmBar } = useDeliverySession();

  const onCartPage = location.pathname === '/cart';
  const onCheckoutPage = location.pathname.startsWith('/checkout');
  const onDeliveryPage = location.pathname.startsWith('/delivery');

  const cartVisible = !hidden
    && !onCartPage
    && !onCheckoutPage
    && cartStats
    && !cartStats.isEmpty
    && cartStats.itemCount > 0;

  const deliveryVisible = !hidden
    && showConfirmBar
    && !onDeliveryPage
    && !onCheckoutPage;

  if (!cartVisible && !deliveryVisible) return null;

  const dual = cartVisible && deliveryVisible;

  return (
    <div
      className={`floating-action-bars${dual ? ' floating-action-bars--dual' : ''}`}
      aria-live="polite"
    >
      <CartSummaryBar hidden={hidden} />
      <DeliveryConfirmBar hidden={hidden} />
    </div>
  );
}
