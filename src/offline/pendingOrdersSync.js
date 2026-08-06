import {
  flushPendingOrders,
  getPendingOrdersCount,
} from './pendingOrdersQueue';
import { isBrowserOnline, subscribeNetworkStatus } from './networkStatus';
import { subscribePendingOrders } from './pendingOrdersQueue';

const RETRY_BASE_MS = 4000;
const RETRY_MAX_MS = 45000;

let started = false;
let flushing = false;
let retryTimer = null;
let retryAttempt = 0;
let onFlushResult = null;

function clearRetry() {
  if (retryTimer) {
    window.clearTimeout(retryTimer);
    retryTimer = null;
  }
}

function scheduleRetry(delayMs) {
  if (typeof window === 'undefined') return;
  clearRetry();
  const delay = Math.min(
    delayMs ?? (RETRY_BASE_MS * (2 ** Math.min(retryAttempt, 3))),
    RETRY_MAX_MS,
  );
  retryTimer = window.setTimeout(() => {
    retryTimer = null;
    flushPendingOrdersNow('retry');
  }, delay);
}

/**
 * Single-flight flush used by auto-sync and manual "upload all".
 */
export async function flushPendingOrdersNow(reason = 'manual') {
  if (flushing) {
    return { sent: 0, failed: 0, results: [], skipped: true };
  }
  if (!isBrowserOnline()) {
    return { sent: 0, failed: 0, results: [], offline: true };
  }

  const count = await getPendingOrdersCount();
  if (!count) {
    retryAttempt = 0;
    return { sent: 0, failed: 0, results: [] };
  }

  flushing = true;
  try {
    if (reason === 'online' || reason === 'startup') {
      await new Promise((r) => window.setTimeout(r, 400));
      if (!isBrowserOnline()) {
        return { sent: 0, failed: 0, results: [], offline: true };
      }
    }

    const result = await flushPendingOrders();

    if (typeof onFlushResult === 'function') {
      try {
        await onFlushResult(result, reason);
      } catch {
        /* ignore UI callback errors */
      }
    }

    if (result.failed > 0 && isBrowserOnline()) {
      retryAttempt += 1;
      scheduleRetry();
    } else {
      retryAttempt = 0;
    }

    const remaining = await getPendingOrdersCount();
    if (remaining > 0 && isBrowserOnline() && result.failed === 0) {
      scheduleRetry(1000);
    }

    return result;
  } catch (err) {
    retryAttempt += 1;
    if (isBrowserOnline()) scheduleRetry();
    return {
      sent: 0,
      failed: 1,
      results: [],
      error: err?.message || 'flush_failed',
    };
  } finally {
    flushing = false;
  }
}

export function isPendingOrdersFlushing() {
  return flushing;
}

/**
 * Module-level auto-sync — survives React effect cleanup / StrictMode remounts.
 */
export function startPendingOrdersAutoSync(options = {}) {
  if (typeof window === 'undefined') return () => {};

  if (options.onFlushResult) {
    onFlushResult = options.onFlushResult;
  }

  if (started) return () => {};

  started = true;

  const unsubNet = subscribeNetworkStatus((online) => {
    if (online) {
      retryAttempt = 0;
      flushPendingOrdersNow('online');
    } else {
      clearRetry();
    }
  });

  let queueTimer = null;
  const unsubQueue = subscribePendingOrders(() => {
    if (!isBrowserOnline()) return;
    if (queueTimer) window.clearTimeout(queueTimer);
    queueTimer = window.setTimeout(() => {
      queueTimer = null;
      flushPendingOrdersNow('queue');
    }, 700);
  });

  const onVisibility = () => {
    if (document.visibilityState === 'visible' && isBrowserOnline()) {
      flushPendingOrdersNow('visibility');
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  if (isBrowserOnline()) {
    flushPendingOrdersNow('startup');
  }

  return () => {
    // Intentionally keep auto-sync alive for the app session.
    // Callers may update onFlushResult by re-invoking startPendingOrdersAutoSync.
    void unsubNet;
    void unsubQueue;
    void onVisibility;
  };
}
