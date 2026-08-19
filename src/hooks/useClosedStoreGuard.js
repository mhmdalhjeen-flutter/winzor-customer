import { createElement, useCallback, useRef, useState } from 'react';
import { isStoreClosed, CLOSED_STORE_CONFIRM } from '../utils/storeOpenStatus';
import StoreOrderConfirmDialog from '../components/checkout/StoreOrderConfirmDialog';

/**
 * Shared closed-store confirm used by cart add (Reels and every other
 * purchase control) and by reservation. One dialog, same Arabic copy.
 */
export default function useClosedStoreGuard() {
  const [open, setOpen] = useState(false);
  const pendingRef = useRef(null);

  const runPending = useCallback(() => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    setOpen(false);
    if (!pending) return;
    Promise.resolve()
      .then(() => pending.run())
      .then(pending.resolve, (error) => pending.resolve({ ok: false, error }));
  }, []);

  const cancelPending = useCallback(() => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    setOpen(false);
    pending?.resolve({ ok: false, cancelled: true });
  }, []);

  const guardClosedStore = useCallback((item, store, run) => {
    if (!isStoreClosed(item, store)) return run();
    return new Promise((resolve) => {
      pendingRef.current = { run, resolve };
      setOpen(true);
    });
  }, []);

  const confirmDialog = createElement(StoreOrderConfirmDialog, {
    open,
    variant: 'closed',
    title: CLOSED_STORE_CONFIRM.title,
    body: CLOSED_STORE_CONFIRM.body,
    confirmLabel: CLOSED_STORE_CONFIRM.confirmLabel,
    cancelLabel: CLOSED_STORE_CONFIRM.cancelLabel,
    onConfirm: runPending,
    onReview: cancelPending,
  });

  return { guardClosedStore, confirmDialog };
}
