import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getPendingOrders,
  getPendingOrdersCount,
  subscribePendingOrders,
  flushPendingOrders,
} from '../offline/pendingOrdersQueue';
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
  const [syncing, setSyncing] = useState(false);
  const syncingRef = useRef(false);

  const refresh = useCallback(async () => {
    const list = await getPendingOrders();
    setItems(list);
    setCount(list.length);
  }, []);

  useEffect(() => {
    refresh();
    return subscribePendingOrders(() => {
      refresh();
    });
  }, [refresh]);

  const syncNow = useCallback(async () => {
    if (syncingRef.current || !isBrowserOnline()) {
      return { sent: 0, failed: 0, results: [] };
    }
    const pending = await getPendingOrdersCount();
    if (!pending) return { sent: 0, failed: 0, results: [] };

    syncingRef.current = true;
    setSyncing(true);
    try {
      const result = await flushPendingOrders();
      await refresh();
      return result;
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [refresh]);

  return {
    items,
    count,
    syncing,
    refresh,
    syncNow,
  };
}
