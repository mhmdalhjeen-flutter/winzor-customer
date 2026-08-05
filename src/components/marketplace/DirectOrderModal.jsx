import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ShoppingBag, CheckCircle2, ImageOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatPrice } from '../../utils/currency';
import { queryClient, queryKeys } from '../../lib/queryClient';
import { CART_VERIFICATION } from '../../utils/verificationGateConfig';
import { useVerificationGate } from '../../context/VerificationGateContext';
import { useAuth } from '../../context/AuthContext';
import { addItemToCart, updateCartItemQty } from '../../utils/cartActions';
import { cartItemMatches, findCartRow } from '../../utils/cartHelpers';
import { getOfferPricing } from '../OfferPriceDisplay';
import { resolveOfferImage, resolveProductImage } from '../../utils/mediaUrl';
import { useToast } from '../../shared/Toast';
import useCartSummary from '../../hooks/useCartSummary';
import ItemPurchaseControls from '../purchase/ItemPurchaseControls';
import {
  normalizePurchaseMode,
  getDefaultPurchaseMethod,
  supportsPrice,
} from '../../utils/purchaseMode';

export default function DirectOrderModal({ offer, itemType = 'offer', open, onClose }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { runWithVerification, handleApiVerificationError } = useVerificationGate();
  const { isAuth } = useAuth();
  const { data: cartStats } = useCartSummary({ enabled: open });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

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

  useEffect(() => {
    if (!open) {
      setSuccess(false);
      setSubmitting(false);
    }
  }, [open]);

  const runCartAction = async (action) => {
    setSubmitting(true);
    try {
      await action();
      setSuccess(true);
      toast('تمت إضافة العنصر إلى السلة.', 'success');
      setTimeout(() => {
        setSuccess(false);
        onClose?.();
      }, 1600);
    } catch (err) {
      if (!handleApiVerificationError(err, () => runCartAction(action), CART_VERIFICATION)) {
        toast(err.response?.data?.message || 'تعذّر الإضافة للسلة', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const wrapAction = (action) => {
    if (!isAuth) {
      runCartAction(action);
      return;
    }
    runWithVerification(() => runCartAction(action), CART_VERIFICATION);
  };

  const handleAdd = ({ purchaseMethod, quantity, requestedAmount }) => {
    wrapAction(() => addItemToCart({
      item: offer,
      itemType,
      quantity,
      purchaseMethod,
      requestedAmount,
      isAuth,
    }));
  };

  const handleUpdate = ({ purchaseMethod, quantity, requestedAmount }) => {
    wrapAction(async () => {
      if (!isAuth) {
        await updateCartItemQty({
          itemId: offer._id,
          itemType,
          quantity: quantity ?? 0,
          purchaseMethod,
          requestedAmount,
          isAuth,
        });
        return;
      }
      const cartData = queryClient.getQueryData(queryKeys.cart)?.raw || queryClient.getQueryData(queryKeys.cart);
      const flatItems = (cartData?.containers || []).flatMap((c) => c.items || []);
      const existing = flatItems.find((row) => cartItemMatches(row, offer._id, itemType, purchaseMethod));

      if (existing || quantity === 0) {
        await updateCartItemQty({
          itemId: offer._id,
          itemType,
          quantity: quantity ?? 0,
          purchaseMethod,
          requestedAmount,
          isAuth,
        });
      } else {
        await addItemToCart({
          item: offer,
          itemType,
          quantity,
          purchaseMethod,
          requestedAmount,
          isAuth,
        });
      }
    });
  };

  const handleClose = () => {
    if (submitting) return;
    setSuccess(false);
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
              disabled={submitting}
            >
              <X size={20} />
            </button>

            {success ? (
              <div className="direct-order-modal__success">
                <CheckCircle2 size={48} className="text-green-500" />
                <p className="font-black text-gray-900 text-lg mt-3">تمت إضافة العنصر إلى السلة.</p>
                <p className="text-sm text-gray-500 font-bold mt-1">يمكنك متابعة التسوق أو فتح السلة</p>
                <button
                  type="button"
                  onClick={goToCart}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-black text-white"
                >
                  <ShoppingBag size={18} />
                  فتح السلة
                </button>
              </div>
            ) : (
              <>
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
                  busy={submitting}
                  currentQty={currentQty}
                  currentAmount={currentAmount}
                  currentMethod={defaultMethod}
                  onAdd={handleAdd}
                  onUpdate={handleUpdate}
                />

                <button
                  type="button"
                  onClick={handleClose}
                  disabled={submitting}
                  className="direct-order-modal__cancel"
                >
                  إغلاق
                </button>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
