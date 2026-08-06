/** Lightweight online/offline helpers shared across offline UX. */

export function isBrowserOnline() {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

/**
 * Subscribe to browser connectivity changes.
 * @param {(online: boolean) => void} listener
 * @returns {() => void} unsubscribe
 */
export function subscribeNetworkStatus(listener) {
  if (typeof window === 'undefined') return () => {};

  const onOnline = () => listener(true);
  const onOffline = () => listener(false);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  return () => {
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
  };
}
