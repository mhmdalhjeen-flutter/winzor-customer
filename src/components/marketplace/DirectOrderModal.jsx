import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ShoppingBag, ImageOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatPrice } from '../../utils/currency';
import { findCartRow } from '../../utils/cartHelpers';
import { getOfferPricing } from '../OfferPriceDisplay';
import { resolveOfferImage, resolveProductImage } from '../../utils/mediaUrl';
import useCartSummary from '../../hooks/useCartSummary';
import useCartMutations from '../../hooks/useCartMutations';
import ItemPurchaseControls from '../purchase/ItemPurchaseControls';
import {
  normalizePurchaseMode,
  getDefaultPurchaseMethod,
  supportsPrice,
} from '../../utils/purchaseMode';

export default function DirectOrderModal({ offer, itemType = 'offer', open, onClose }) {
  const navigate = useNavigate();
  const { data: cartStats } = useCartSummary({ enabled: open });
  const { addToCart, updateLine, confirmDialog } = useCartMutations();

  const isProduct = itemType === 'product';
  const store = offer?.store;
  const itemImageSrc = isProduct
    ? resolveProductImage(offer, { width: 300 })
    : resolveOfferImage(offer, { width: 300 });
  const pricing = isProduct
    ? {
        finalPrice: offer?.price ?? 0,
        displayNew: formatPrice(offer?.price, offer?.currency),
        currency: offer?.currency,
      }
    : getOfferPricing(offer);
  const itemTitle = isProduct ? (offer?.name || offer?.title) : offer?.title;
  const unitPrice = pricing?.finalPrice ?? 0;
  const purchaseMode = normalizePurchaseMode(offer?.purchaseMode);
  const defaultMethod = getDefaultPurchaseMethod(purchaseMode);

  const qtyRow = findCartRow(cartStats, offer?._id, itemType, 'quantity');
  const priceRow = findCartRow(cartStats, offer?._id, itemType, 'price');
  const currentQty = qtyRow?.quantity || 0;
  const currentAmount = priceRow?.requestedAmount ?? priceRow?.lineTotal ?? 0;
  const inCart = currentQty > 0 || currentAmount > 0;

  const handleAdd = ({ purchaseMethod, quantity, requestedAmount }) => {
    addToCart({ item: offer, itemType, quantity, purchaseMethod, requestedAmount, store: offer?.store });
  };

  const handleUpdate = ({ purchaseMethod, quantity, requestedAmount }) => {
    // The line already exists in the cart, so this is always an absolute set.
    updateLine({
      itemId: offer._id,
      itemType,
      quantity: quantity ?? 0,
      purchaseMethod,
      requestedAmount,
    });
  };

  const handleClose = () => {
    onClose?.();
  };

  const goToCart = () => {
    handleClose();
    navigate('/cart');
  };

  const priceHint = useMemo(() => {
    if (!supportsPrice(purchaseMode)) return null;
    return 'يمكنك الطلب بالكمية أو بالقيمة حسب إعداد المتجر';
  }, [purchaseMode]);

  if (!offer) return null;

  return (
    <AnimatePresence>
      {open && (
        <div className="direct-order-modal" role="dialog" aria-modal="true" aria-label="إضافة للسلة">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="direct-order-modal__backdrop"
            onClick={handleClose}
          />
          <motion.div
            initial={{ y: 48, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 48, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="direct-order-modal__panel"
            dir="rtl"
          >
            <button
              type="button"
              onClick={handleClose}
              className="direct-order-modal__close"
              aria-label="إغلاق"
            >
              <X size={20} />
            </button>

            <div className="direct-order-modal__product">
              <div className="direct-order-modal__image-wrap">
                {itemImageSrc ? (
                  <img src={itemImageSrc} alt="" className="direct-order-modal__image" />
                ) : (
                  <div className="direct-order-modal__image-placeholder">
                    <ImageOff size={32} />
                  </div>
                )}
              </div>
              <div className="direct-order-modal__details">
                <h3 className="direct-order-modal__title">{itemTitle}</h3>
                <p className="direct-order-modal__store">{store?.name || 'متجر'}</p>
                <p className="direct-order-modal__unit-price">
                  {pricing?.displayNew || formatPrice(unitPrice, pricing?.currency || offer?.currency)}
                  <span className="direct-order-modal__unit-label"> / للوحدة</span>
                </p>
              </div>
            </div>

            {priceHint && (
              <p className="text-[11px] font-bold text-gray-400 px-0.5">{priceHint}</p>
            )}

            <ItemPurchaseControls
              item={offer}
              itemType={itemType}
              currency={pricing?.currency || offer?.currency}
              compact={false}
              currentQty={currentQty}
              currentAmount={currentAmount}
              currentMethod={defaultMethod}
              onAdd={handleAdd}
              onUpdate={handleUpdate}
            />

            {inCart && (
              <button
                type="button"
                onClick={goToCart}
                className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-black text-white"
              >
                <ShoppingBag size={18} />
                فتح السلة
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              className="direct-order-modal__cancel"
            >
              إغلاق
            </button>
          </motion.div>
        </div>
      )}
      {confirmDialog}
    </AnimatePresence>
  );
}
