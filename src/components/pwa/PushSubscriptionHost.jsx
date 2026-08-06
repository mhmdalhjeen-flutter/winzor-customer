import { useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { isPushSupported, subscribeToPush } from '../../pwa/pushNotifications';

/**
 * Registers Web Push after authentication without blocking UI.
 * Skips when push is unsupported or notification permission is denied.
 */
export default function PushSubscriptionHost() {
  const { isAuth } = useAuth();
  const attemptedForAuthRef = useRef(false);

  useEffect(() => {
    if (!isAuth) {
      attemptedForAuthRef.current = false;
      return undefined;
    }
    if (!isPushSupported()) return undefined;
    if (Notification.permission === 'denied') return undefined;

    const run = () => {
      if (attemptedForAuthRef.current && Notification.permission !== 'default') return;
      attemptedForAuthRef.current = true;
      subscribeToPush().catch(() => {});
    };

    const onOnline = () => run();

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
