import { createElement, useCallback, useRef, useState } from 'react';
import { useToast } from '../shared/Toast';
import { useAuth } from '../context/AuthContext';
import { useVerificationGate } from '../context/VerificationGateContext';
import { CART_VERIFICATION } from '../utils/verificationGateConfig';
import { addItemToCart, updateCartItemQty, removeCartItem } from '../utils/cartActions';
import { isStoreClosed } from '../utils/storeOpenStatus';
import StoreOrderConfirmDialog from '../components/checkout/StoreOrderConfirmDialog';

export const OFFLINE_CART_MSG = 'تم الحفظ محلياً — سيُرسل تلقائياً عند عودة الإنترنت';

/**
 * The single entry point for cart writes across the app.
 *
 * Wraps the optimistic cart actions with the auth/verification gate and
 * consistent messaging, so no feature has to reimplement the offline or
 * retry behaviour. The returned functions resolve after the background
 * request settles, but the cart cache is already updated when they are
 * called — callers should not gate their UI on the returned promise.
 */
export default function useCartMutations({ silent = false } = {}) {
  const { toast } = useToast();
  const { isAuth } = useAuth();
  const { runWithVerification, handleApiVerificationError } = useVerificationGate();
  const [closedStoreOpen, setClosedStoreOpen] = useState(false);
  const pendingClosedAddRef = useRef(null);

  const notify = useCallback((message, tone) => {
    if (!silent) toast(message, tone);
  }, [silent, toast]);

  const run = useCallback((action, { successMessage } = {}) => new Promise((resolve) => {
    const perform = async () => {
      try {
        const result = await action();
        if (result?.queuedOffline) {
          notify(OFFLINE_CART_MSG, 'info');
        } else if (successMessage) {
          notify(successMessage, 'success');
        }
        resolve({ ok: true, ...result });
      } catch (err) {
        if (handleApiVerificationError(err, perform, CART_VERIFICATION)) {
          resolve({ ok: false, verificationRequired: true });
          return;
        }
        notify(err?.response?.data?.message || 'تعذّر تحديث السلة', 'error');
        resolve({ ok: false, error: err });
      }
    };

    if (!isAuth) {
      perform();
      return;
    }
    // Unverified users get the prompt first; the action resumes afterwards.
    if (!runWithVerification(perform, CART_VERIFICATION)) {
      resolve({ ok: false, verificationRequired: true });
    }
  }), [isAuth, runWithVerification, handleApiVerificationError, notify]);

  const executeAdd = useCallback((
    { item, itemType, quantity = 1, purchaseMethod = 'quantity', requestedAmount },
    options = {},
  ) => run(
    () => addItemToCart({ item, itemType, quantity, purchaseMethod, requestedAmount, isAuth }),
    { successMessage: options.successMessage ?? 'تمت إضافة العنصر إلى السلة.' },
  ), [run, isAuth]);

  const addToCart = useCallback((payload = {}, options = {}) => {
    const { item, store } = payload;
    if (!options.skipClosedCheck && isStoreClosed(item, store)) {
      return new Promise((resolve) => {
        pendingClosedAddRef.current = { payload, options, resolve };
        setClosedStoreOpen(true);
      });
    }
    return executeAdd(payload, options);
  }, [executeAdd]);

  const confirmClosedStoreSend = useCallback(() => {
    const pending = pendingClosedAddRef.current;
    pendingClosedAddRef.current = null;
    setClosedStoreOpen(false);
    if (!pending) return;
    executeAdd(pending.payload, pending.options).then(pending.resolve);
  }, [executeAdd]);

  const cancelClosedStoreSend = useCallback(() => {
    const pending = pendingClosedAddRef.current;
    pendingClosedAddRef.current = null;
    setClosedStoreOpen(false);
    pending?.resolve({ ok: false, cancelled: true });
  }, []);

  const confirmDialog = createElement(StoreOrderConfirmDialog, {
    open: closedStoreOpen,
    variant: 'closed',
    title: 'هذا المتجر مغلق حاليًا',
    body: 'هل تريد إرسال الطلب ليتم التعامل معه عند فتح المتجر؟',
    confirmLabel: 'إرسال الطلب',
    cancelLabel: 'إلغاء',
    onConfirm: confirmClosedStoreSend,
    onReview: cancelClosedStoreSend,
  });

  const updateLine = useCallback((
    { itemId, itemType, quantity, purchaseMethod = 'quantity', requestedAmount },
    options = {},
  ) => run(
    () => updateCartItemQty({
      itemId, itemType, quantity, purchaseMethod, requestedAmount, isAuth,
    }),
    { successMessage: options.successMessage ?? null },
  ), [run, isAuth]);

  const removeLine = useCallback((
    { itemId, itemType, purchaseMethod = 'quantity' },
    options = {},
  ) => run(
    () => removeCartItem({ itemId, itemType, purchaseMethod, isAuth }),
    { successMessage: options.successMessage ?? null },
  ), [run, isAuth]);

  return { addToCart, updateLine, removeLine, isAuth, confirmDialog };
}
