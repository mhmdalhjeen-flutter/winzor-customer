import { useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  isPushSupported,
  subscribeToPush,
  logPushDiagnostic,
} from '../../pwa/pushNotifications';

const RETRYABLE_REASONS = new Set([
  'vapid_unavailable',
  'service_worker_not_ready',
  'backend_subscribe_failed',
  'subscribe_failed',
]);

/**
 * Registers Web Push after authentication without blocking UI.
 * Re-syncs existing browser subscriptions with the backend on each login.
 */
export default function PushSubscriptionHost() {
  const { isAuth } = useAuth();
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!isAuth) {
      inFlightRef.current = false;
      return undefined;
    }
    if (!isPushSupported()) return undefined;
    if (Notification.permission === 'denied') {
      logPushDiagnostic('host_skipped_denied', { ok: false, level: 'error' });
      return undefined;
    }

    const run = async () => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      try {
        const result = await subscribeToPush();
        if (!result.ok && RETRYABLE_REASONS.has(result.reason)) {
          inFlightRef.current = false;
        }
      } catch (err) {
        logPushDiagnostic('host_unhandled_error', {
          ok: false,
          level: 'error',
          message: err?.message || 'unknown',
        });
        inFlightRef.current = false;
      }
    };

    const onOnline = () => {
      run();
    };

    if ('requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(run, { timeout: 4000 });
      window.addEventListener('online', onOnline);
      return () => {
        window.cancelIdleCallback?.(idleId);
        window.removeEventListener('online', onOnline);
      };
    }

    const timeoutId = window.setTimeout(run, 1200);
    window.addEventListener('online', onOnline);
    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener('online', onOnline);
    };
  }, [isAuth]);

  return null;
}
