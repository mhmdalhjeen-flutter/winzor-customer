import {
  flushPendingOrders,
  getPendingOrdersCount,
  getRetryablePendingOrdersCount,
  subscribePendingOrders,
} from './pendingOrdersQueue';
import { isBrowserOnline, subscribeNetworkStatus } from './networkStatus';

const RETRY_BASE_MS = 8000;
const RETRY_MAX_MS = 60000;
/** Hard cap on consecutive automatic flush rounds after failures */
const MAX_AUTO_RETRY_ROUNDS = 3;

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
  if (retryAttempt >= MAX_AUTO_RETRY_ROUNDS) return;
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
    return { sent: 0, failed: 0, skipped: 0, results: [], busy: true };
  }
  if (!isBrowserOnline()) {
    return { sent: 0, failed: 0, skipped: 0, results: [], offline: true };
  }

  const retryable = await getRetryablePendingOrdersCount();
  const total = await getPendingOrdersCount();
  if (!total) {
    retryAttempt = 0;
    return { sent: 0, failed: 0, skipped: 0, results: [] };
  }

  // Nothing safe to auto-retry (e.g. all 429 / permanent failures).
  if (reason !== 'manual' && reason !== 'force' && retryable < 1) {
    clearRetry();
    return { sent: 0, failed: 0, skipped: total, results: [], blocked: true };
  }

  flushing = true;
  try {
    if (reason === 'online' || reason === 'startup') {
      await new Promise((r) => window.setTimeout(r, 400));
      if (!isBrowserOnline()) {
        return { sent: 0, failed: 0, skipped: 0, results: [], offline: true };
      }
    }

    const result = await flushPendingOrders({
      forceAll: reason === 'force',
    });

    if (typeof onFlushResult === 'function') {
      try {
        await onFlushResult(result, reason);
      } catch {
        /* ignore UI callback errors */
      }
    }

    // Never auto-retry after rate limiting.
    if (result.rateLimited) {
      clearRetry();
      retryAttempt = MAX_AUTO_RETRY_ROUNDS;
      return result;
    }

    const stillRetryable = await getRetryablePendingOrdersCount();
    if (stillRetryable > 0 && isBrowserOnline() && result.failed > 0) {
      retryAttempt += 1;
      scheduleRetry();
    } else {
      retryAttempt = 0;
      clearRetry();
    }

    return result;
  } catch (err) {
    retryAttempt += 1;
    if (isBrowserOnline() && retryAttempt < MAX_AUTO_RETRY_ROUNDS) {
      scheduleRetry();
    }
    return {
      sent: 0,
      failed: 1,
      skipped: 0,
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

  subscribeNetworkStatus((online) => {
    if (online) {
      retryAttempt = 0;
      flushPendingOrdersNow('online');
    } else {
      clearRetry();
    }
  });

  let queueTimer = null;
  subscribePendingOrders((detail) => {
    // CRITICAL: only new enqueues may trigger auto-flush.
    // Status updates (uploading/failed) used to re-trigger flush every ~700ms
    // and spam POST /cart/containers/:id/confirm until the API returned 429.
    if (detail?.type !== 'enqueue') return;
    if (!isBrowserOnline()) return;
    if (flushing) return;
    if (queueTimer) window.clearTimeout(queueTimer);
    queueTimer = window.setTimeout(() => {
      queueTimer = null;
      retryAttempt = 0;
      flushPendingOrdersNow('enqueue');
    }, 900);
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

  return () => {};
}
