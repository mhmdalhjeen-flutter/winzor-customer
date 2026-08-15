import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Package } from 'lucide-react';
import useCartSummary from '../../hooks/useCartSummary';
import '../../styles/cartSummaryBar.css';

export default function CartSummaryBar({ hidden = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { data: cartStats } = useCartSummary();

  const onCartPage = location.pathname === '/cart';
  const onCheckoutPage = location.pathname.startsWith('/checkout');
  const show = !hidden
    && !onCartPage
    && !onCheckoutPage
    && cartStats
    && !cartStats.isEmpty
    && cartStats.itemCount > 0;

  const storeCount = cartStats?.storeCount || 0;
  const storeLabel = storeCount === 1 ? 'متجر' : storeCount === 2 ? 'متجران' : 'متاجر';

  return (
    <AnimatePresence>
      {show && (
        <motion.button
          type="button"
          className="cart-summary-bar"
          onClick={() => navigate('/cart')}
          aria-label="إتمام إرسال الطلبات"
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 16, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          whileTap={{ scale: 0.98 }}
        >
          <span className="cart-summary-bar__icon-wrap">
            <Package size={20} strokeWidth={2.2} />
          </span>
          <span className="cart-summary-bar__text">
            <strong className="cart-summary-bar__title">إتمام إرسال الطلبات</strong>
            <span className="cart-summary-bar__stores">
              {storeCount}
              {' '}
              {storeLabel}
            </span>
          </span>
          <span className="cart-summary-bar__chevron" aria-hidden>‹</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
