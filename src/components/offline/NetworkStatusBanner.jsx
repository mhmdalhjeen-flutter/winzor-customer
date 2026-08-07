import React, { useEffect, useRef, useState } from 'react';
import { useNetworkStatus, usePendingOrders } from '../../hooks/useOfflineSupport';

const RECONNECT_VISIBLE_MS = 2600;

/**
 * Fixed lightweight connectivity banner below the header.
 * Offline: sticky soft-red. Online (brief): soft-green success, then auto-hide.
 */
export default function NetworkStatusBanner() {
  const online = useNetworkStatus();
  const { count } = usePendingOrders();
  const [phase, setPhase] = useState(() => (online ? 'hidden' : 'offline'));
  const wasOnlineRef = useRef(online);
  const hideTimerRef = useRef(null);

  useEffect(() => {
    const wasOnline = wasOnlineRef.current;
    wasOnlineRef.current = online;

    if (!online) {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      setPhase('offline');
      return undefined;
    }

    if (!wasOnline && online) {
      setPhase('online');
      hideTimerRef.current = window.setTimeout(() => {
        setPhase('hidden');
        hideTimerRef.current = null;
      }, RECONNECT_VISIBLE_MS);
    }

    return () => {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, [online]);

  if (phase === 'hidden') return null;

  const isOffline = phase === 'offline';
  const reconnectMessage = count > 0
    ? '🟢 تم الاتصال بالإنترنت، سيتم تنفيذ العمليات المحفوظة تلقائياً.'
    : '🟢 تم الاتصال بالإنترنت';

  return (
    <div
      className={`network-status-banner ${isOffline ? 'network-status-banner--offline' : 'network-status-banner--online'}`}
      role="status"
      aria-live="polite"
      dir="rtl"
    >
      <p className="network-status-banner__text">
        {isOffline ? '📶 لا يوجد اتصال بالإنترنت' : reconnectMessage}
      </p>
    </div>
  );
}
