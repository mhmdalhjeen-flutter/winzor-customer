import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getPendingOrders,
  removePendingOrder,
  releaseConsumedCartLines,
  uploadPendingOrder,
  subscribePendingOrders,
  subscribePendingOrdersSync,
  isStoreOrderOp,
  PENDING_ORDER_STATUS,
} from '../offline/pendingOrdersQueue';
import { queryClient, queryKeys } from '../lib/queryClient';
import {
  flushPendingOrdersNow,
  isPendingOrdersFlushing,
} from '../offline/pendingOrdersSync';
import { isBrowserOnline, subscribeNetworkStatus } from '../offline/networkStatus';

export function useNetworkStatus() {
  const [online, setOnline] = useState(() => isBrowserOnline());

  useEffect(() => {
    setOnline(isBrowserOnline());
    return subscribeNetworkStatus(setOnline);
  }, []);

  return online;
}

export function usePendingOrders() {
  const [items, setItems] = useState([]);
  const [count, setCount] = useState(0);
  const [syncing, setSyncing] = useState(() => isPendingOrdersFlushing());
  const [activeUploadId, setActiveUploadId] = useState(null);
  const uploadingRef = useRef(false);

  const refresh = useCallback(async () => {
    const list = await getPendingOrders();
    setItems(list);
    setCount(list.length);
  }, []);

  useEffect(() => {
    refresh();
    const unsubQueue = subscribePendingOrders(() => {
      refresh();
    });
    const unsubSync = subscribePendingOrdersSync((detail) => {
      if (detail?.state === 'uploading') {
        setSyncing(true);
        setActiveUploadId(detail.id || null);
      }
      if (detail?.state === 'flush-start') {
        setSyncing(true);
      }
      if (
        detail?.state === 'flush-done'
        || detail?.state === 'success'
        || detail?.state === 'failed'
      ) {
        setSyncing(isPendingOrdersFlushing());
        if (detail?.state !== 'uploading') {
          setActiveUploadId((prev) => (detail.id && prev === detail.id ? null : prev));
        }
        refresh();
      }
    });
    return () => {
      unsubQueue();
      unsubSync();
    };
  }, [refresh]);

  const syncNow = useCallback(async () => {
    setSyncing(true);
    try {
      const result = await flushPendingOrdersNow('manual');
      await refresh();
      return result;
    } finally {
      setSyncing(isPendingOrdersFlushing());
    }
  }, [refresh]);

  const uploadOne = useCallback(async (id) => {
    if (uploadingRef.current) {
      return { ok: false, skipped: true };
    }
    uploadingRef.current = true;
    setActiveUploadId(id);
    setSyncing(true);
    try {
      // Manual upload may retry items that auto-sync blocked (e.g. prior 429).
      const result = await uploadPendingOrder(id, { force: true });
      await refresh();
      return result;
    } finally {
      uploadingRef.current = false;
      setActiveUploadId(null);
      setSyncing(isPendingOrdersFlushing());
    }
  }, [refresh]);

  const cancelOne = useCallback(async (id) => {
    const entry = (await getPendingOrders()).find((item) => item.id === id);
    await removePendingOrder(id);

    // Cancelling an offline order hands its items back to the cart instead of
    // discarding what the customer picked.
    if (entry && isStoreOrderOp(entry)) {
      await releaseConsumedCartLines(id);
      queryClient.invalidateQueries({ queryKey: queryKeys.cart });
    }

    await refresh();
    return true;
  }, [refresh]);

  return {
    items,
    count,
    syncing,
    activeUploadId,
    refresh,
    syncNow,
    uploadOne,
    cancelOne,
    PENDING_ORDER_STATUS,
  };
}
