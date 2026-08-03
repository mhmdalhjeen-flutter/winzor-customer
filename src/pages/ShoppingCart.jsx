import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingCart as ShoppingCartIcon, Loader2, Minus, Plus, Trash2, CheckCircle2, Package,
} from 'lucide-react';
import { queryKeys } from '../lib/queryClient';
import { formatPrice } from '../utils/currency';
import { formatOrderLineMeta } from '../utils/purchaseMode';
import {
  getCartRowId, getCartRowName, getCartRowImage, getStoreIdFromContainer, normalizeCartItemType,
} from '../utils/cartHelpers';
import useCartSummary from '../hooks/useCartSummary';
import { useToast } from '../shared/Toast';
import { useAuth } from '../context/AuthContext';
import { useAuthGate } from '../context/AuthGateContext';
import { useCheckout } from '../context/CheckoutContext';
import { AUTH_GATE_MESSAGES } from '../utils/authGateMessages';
import { updateCartItemQty, removeCartItem } from '../utils/cartActions';
import OrdersWorkflowNav from '../components/orders/OrdersWorkflowNav';
import '../styles/shoppingCart.css';

function getStoreLogo(container) {
  return container?.store?.logo
    || container?.items?.[0]?.item?.store?.logo
    || '';
}

function getStoreInitial(name) {
  return (name || 'م').charAt(0).toUpperCase();
}

function CartItemRow({ row, busy, onUpdateQty, onRemove }) {
  const name = getCartRowName(row);
  const image = getCartRowImage(row);
  const purchaseMethod = row.purchaseMethod || 'quantity';
  const unitPrice = row.unitPrice ?? row.item?.price ?? row.item?.finalPrice ?? 0;
  const lineTotal = row.lineTotal ?? (purchaseMethod === 'price' ? (row.requestedAmount ?? unitPrice) : unitPrice * row.quantity);
  const currency = row.item?.currency || 'ILS';
  const isPricePurchase = purchaseMethod === 'price';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ type: 'spring', stiffness: 480, damping: 34 }}
      className="cart-item-row"
    >
      <div className="cart-item-row__media">
        {image ? (
          <img src={image} alt="" />
        ) : (
          <div className="cart-item-row__placeholder"><Package size={18} /></div>
        )}
      </div>

      <div className="cart-item-row__body">
        <p className="cart-item-row__name">{name}</p>
        <p className="cart-item-row__math">
          <span>{formatOrderLineMeta(row, currency)}</span>
          <span className="cart-item-row__equals">{formatPrice(lineTotal, currency)}</span>
        </p>
        <div className="cart-item-row__controls">
          {!isPricePurchase ? (
            <div className="cart-item-row__qty">
              <button
                type="button"
                className="cart-qty-btn"
                disabled={busy}
                onClick={() => onUpdateQty(row, row.quantity - 1)}
                aria-label="تقليل"
              >
                <Minus size={15} />
              </button>
              <span className="cart-qty-value">{row.quantity}</span>
              <button
                type="button"
                className="cart-qty-btn"
                disabled={busy || row.quantity >= 99}
                onClick={() => onUpdateQty(row, row.quantity + 1)}
                aria-label="زيادة"
              >
                <Plus size={15} />
              </button>
            </div>
          ) : (
            <span className="cart-item-row__price-badge">بالقيمة</span>
          )}
          <button
            type="button"
            className="cart-remove-btn"
            disabled={busy}
            onClick={() => onRemove(row)}
            aria-label="حذف"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function StoreContainerCard({
  container,
  index,
  proceeding,
  deleting,
  onUpdateQty,
  onRemove,
  onProceed,
  onDeleteContainer,
  busyItemId,
}) {
  const storeId = getStoreIdFromContainer(container);
  const storeName = container.storeName || container.store?.name || 'متجر';
  const logo = getStoreLogo(container);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98, height: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 32, delay: index * 0.03 }}
      className="store-container-card"
    >
      <header className="store-container-card__head">
        <div className="store-container-card__store">
          {logo ? (
            <img src={logo} alt="" className="store-container-card__logo" />
          ) : (
            <div className="store-container-card__logo store-container-card__logo--fallback">
              {getStoreInitial(storeName)}
            </div>
          )}
          <h3 className="store-container-card__name">{storeName}</h3>
        </div>
        <button
          type="button"
          className="store-container-card__delete"
          disabled={deleting || proceeding}
          onClick={() => onDeleteContainer(storeId, storeName, container.items || [])}
          aria-label="حذف سلة المتجر"
        >
          <Trash2 size={15} />
        </button>
      </header>

      <div className="store-container-card__items">
        <AnimatePresence initial={false}>
          {(container.items || []).map((row) => (
            <CartItemRow
              key={`${getCartRowId(row)}-${normalizeCartItemType(row.itemType)}`}
              row={row}
              busy={busyItemId === getCartRowId(row)}
              onUpdateQty={onUpdateQty}
              onRemove={onRemove}
            />
          ))}
        </AnimatePresence>
      </div>

      <footer className="store-container-card__foot">
        <div className="store-container-card__total-row">
          <span className="store-container-card__total-label">إجمالي المتجر</span>
          <strong className="store-container-card__total-value">
            {formatPrice(container.total, 'ILS')}
          </strong>
        </div>
        <button
          type="button"
          className="store-container-card__confirm"
          disabled={proceeding || deleting}
          onClick={() => onProceed(storeId, storeName)}
        >
          {proceeding ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
          تأكيد الطلب
        </button>
      </footer>
    </motion.article>
  );
}

export default function ShoppingCart() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { isAuth } = useAuth();
  const { runWithAuth } = useAuthGate();
  const { startCheckout } = useCheckout();
  const { data: cartStats, isLoading } = useCartSummary();
  const [busyItemId, setBusyItemId] = useState(null);
  const [proceedingStoreId, setProceedingStoreId] = useState(null);
  const [deletingStoreId, setDeletingStoreId] = useState(null);
  const [proceedingAll, setProceedingAll] = useState(false);

  const containers = cartStats?.containers || [];
  const grandTotal = cartStats?.grandTotal ?? 0;
  const storeCount = cartStats?.storeCount ?? 0;
  const itemCount = cartStats?.itemCount ?? 0;
  const subtotal = containers.reduce((sum, c) => sum + (c.total || 0), 0);

  const refreshCart = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: queryKeys.cart });
  }, [qc]);

  const updateQty = async (row, newQty) => {
    const itemId = getCartRowId(row);
    const itemType = normalizeCartItemType(row.itemType);
    const purchaseMethod = row.purchaseMethod || 'quantity';

    if (newQty <= 0) {
      await removeItem(row);
      return;
    }

    setBusyItemId(`${itemId}-${purchaseMethod}`);
    try {
      await updateCartItemQty({ itemId, itemType, quantity: newQty, purchaseMethod, isAuth });
      await refreshCart();
    } catch (err) {
      toast(err.response?.data?.message || 'تعذّر تحديث الكمية', 'error');
      await refreshCart();
    } finally {
      setBusyItemId(null);
    }
  };

  const removeItem = async (row) => {
    const itemId = getCartRowId(row);
    const itemType = normalizeCartItemType(row.itemType);
    const purchaseMethod = row.purchaseMethod || 'quantity';
    setBusyItemId(`${itemId}-${purchaseMethod}`);
    try {
      await removeCartItem({ itemId, itemType, purchaseMethod, isAuth });
      await refreshCart();
    } catch (err) {
      toast(err.response?.data?.message || 'تعذّر الحذف', 'error');
    } finally {
      setBusyItemId(null);
    }
  };

  const deleteContainer = async (storeId, storeName, items) => {
    if (!window.confirm(`حذف سلة «${storeName}» وجميع منتجاتها؟`)) return;
    setDeletingStoreId(storeId);
    try {
      await Promise.all(
        items.map((row) => removeCartItem({
          itemId: getCartRowId(row),
          itemType: normalizeCartItemType(row.itemType),
          isAuth,
        })),
      );
      toast('تم حذف سلة المتجر', 'info');
      await refreshCart();
    } catch (err) {
      toast(err.response?.data?.message || 'تعذّر حذف السلة', 'error');
      await refreshCart();
    } finally {
      setDeletingStoreId(null);
    }
  };

  const proceedToCheckout = (storeId, storeName) => {
    setProceedingStoreId(storeId);
    startCheckout({ mode: 'single', storeIds: [String(storeId)] });
    navigate(`/checkout/review/${storeId}`);
    setProceedingStoreId(null);
  };

  const proceedStore = (storeId, storeName) => {
    runWithAuth(
      () => proceedToCheckout(storeId, storeName),
      AUTH_GATE_MESSAGES.orderConfirm,
    );
  };

  const proceedAllToCheckout = () => {
    setProceedingAll(true);
    const storeIds = containers.map((c) => String(getStoreIdFromContainer(c)));
    startCheckout({ mode: 'all', storeIds });
    navigate('/checkout/review/all');
    setProceedingAll(false);
  };

  const proceedAll = () => {
    runWithAuth(proceedAllToCheckout, AUTH_GATE_MESSAGES.orderConfirm);
  };

  return (
    <div className="shopping-cart-page" dir="rtl">
      <header className="orders-workflow-header">
        <div className="orders-workflow-header__main">
          <h1 className="orders-workflow-header__title">
            <ShoppingCartIcon size={24} strokeWidth={2.2} />
            سلة المشتريات
          </h1>
          <p className="orders-workflow-header__subtitle">كل متجر له سلة مستقلة</p>
        </div>
        <OrdersWorkflowNav current="cart" />
      </header>

      {isLoading && (
        <div className="shopping-cart-page__loading">
          <Loader2 className="animate-spin" size={28} />
        </div>
      )}

      {!isLoading && storeCount === 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="shopping-cart-page__empty"
        >
          <ShoppingCartIcon size={48} strokeWidth={1.2} />
          <p>سلتك فارغة</p>
          <span>اضغط «أضف» على أي منتج أو عرض لإضافته هنا</span>
          <button type="button" onClick={() => navigate('/explore')} className="shopping-cart-page__cta">
            تصفّح المتاجر
          </button>
        </motion.div>
      )}

      {!isLoading && storeCount > 0 && (
        <>
          <div className="shopping-cart-page__containers">
            <AnimatePresence initial={false}>
              {containers.map((container, index) => {
                const storeId = getStoreIdFromContainer(container);
                return (
                  <StoreContainerCard
                    key={storeId || container.id}
                    container={container}
                    index={index}
                    proceeding={proceedingStoreId === storeId}
                    deleting={deletingStoreId === storeId}
                    onUpdateQty={updateQty}
                    onRemove={removeItem}
                    onProceed={proceedStore}
                    onDeleteContainer={deleteContainer}
                    busyItemId={busyItemId}
                  />
                );
              })}
            </AnimatePresence>
          </div>

          <motion.footer
            layout
            className="cart-grand-summary"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="cart-grand-summary__card">
              <div className="cart-grand-summary__rows">
                <div className="cart-grand-summary__row">
                  <span>عدد المتاجر</span>
                  <strong>{storeCount}</strong>
                </div>
                <div className="cart-grand-summary__row">
                  <span>عدد العناصر</span>
                  <strong>{itemCount}</strong>
                </div>
                <div className="cart-grand-summary__row">
                  <span>المجموع الفرعي</span>
                  <strong>{formatPrice(subtotal, 'ILS')}</strong>
                </div>
                <div className="cart-grand-summary__row cart-grand-summary__row--total">
                  <span>الإجمالي النهائي</span>
                  <strong>{formatPrice(grandTotal, 'ILS')}</strong>
                </div>
              </div>
              <button
                type="button"
                className="cart-grand-summary__confirm-all"
                disabled={proceedingAll || Boolean(proceedingStoreId) || Boolean(deletingStoreId)}
                onClick={proceedAll}
              >
                {proceedingAll ? <Loader2 size={20} className="animate-spin" /> : <CheckCircle2 size={20} />}
                تأكيد جميع الطلبات
              </button>
            </div>
          </motion.footer>
        </>
      )}
    </div>
  );
}
