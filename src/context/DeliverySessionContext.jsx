import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useEffect,
} from 'react';
import {
  loadDeliverySession,
  saveDeliverySession,
  clearDeliverySession as clearStoredSession,
  isDeliveryInfoDismissed,
  setDeliveryInfoDismissed,
  createDeliverySessionId,
} from '../utils/deliverySessionStorage';
import {
  getDeliveryCompanyById,
  normalizeDeliverySession,
  fetchDeliveryCompanies,
} from '../utils/deliveryCompanies';
import { buildDeliveryFeeBreakdown } from '../utils/deliveryPaymentHelpers';
import { subscribePendingOrdersSync } from '../offline/pendingOrdersQueue';

const DeliverySessionContext = createContext(null);

/** Session is active only while collecting orders for an open delivery trip. */
export function isCollectingDeliverySession(session) {
  return Boolean(
    session?.companyId
    && !session?.submitted
    && session?.phase !== 'completed',
  );
}

export function DeliverySessionProvider({ children }) {
  const [session, setSession] = useState(() => normalizeDeliverySession(loadDeliverySession()));

  useEffect(() => {
    saveDeliverySession(session);
  }, [session]);

  const hydrateSessionCompany = useCallback(() => {
    setSession((prev) => normalizeDeliverySession(prev));
  }, []);

  useEffect(() => {
    fetchDeliveryCompanies().then(() => {
      hydrateSessionCompany();
    });
  }, [hydrateSessionCompany]);

  // A synced offline order writes its real id straight into stored session,
  // so re-read it rather than keeping the placeholder in React state.
  useEffect(() => subscribePendingOrdersSync((detail) => {
    if (detail?.state !== 'success') return;
    setSession((prev) => {
      const stored = normalizeDeliverySession(loadDeliverySession());
      return stored?.sessionId === prev?.sessionId ? stored : prev;
    });
  }), []);

  const hasActiveSession = isCollectingDeliverySession(session);
  const confirmedOrderCount = session?.orders?.length ?? 0;
  const storeCount = useMemo(() => {
    const ids = new Set((session?.orders || []).map((o) => String(o.storeId)));
    return ids.size;
  }, [session?.orders]);

  const feeBreakdown = useMemo(() => {
    if (!session?.company || confirmedOrderCount === 0) {
      return { lines: [], total: 0, currency: 'ILS' };
    }
    return buildDeliveryFeeBreakdown(session.company, confirmedOrderCount);
  }, [session?.company, confirmedOrderCount]);

  const estimatedCost = feeBreakdown.total;

  const showConfirmBar = Boolean(
    hasActiveSession
    && confirmedOrderCount > 0
    && !session?.submitted,
  );

  const shouldShowInfoDialog = useCallback(() => {
    if (hasActiveSession) return false;
    return !isDeliveryInfoDismissed();
  }, [hasActiveSession]);

  const dismissInfoDialog = useCallback((dontShowAgain) => {
    if (dontShowAgain) {
      setDeliveryInfoDismissed(true);
    }
  }, []);

  const startSession = useCallback((company) => {
    setSession({
      sessionId: createDeliverySessionId(),
      companyId: company.id,
      company,
      orders: [],
      submitted: false,
      phase: 'collecting',
      createdAt: Date.now(),
    });
  }, []);

  const changeCompany = useCallback((company) => {
    setSession((prev) => {
      if (!isCollectingDeliverySession(prev)) {
        return {
          sessionId: createDeliverySessionId(),
          companyId: company.id,
          company,
          orders: [],
          submitted: false,
          phase: 'collecting',
          createdAt: Date.now(),
        };
      }
      return {
        ...prev,
        companyId: company.id,
        company,
      };
    });
  }, []);

  /**
   * Attach a confirmed order to the open trip.
   * An order confirmed offline has no server id yet, so it carries the id of
   * its queued operation instead; the sync resolves it once uploaded.
   */
  const attachConfirmedOrder = useCallback(({
    orderId, pendingOpId = null, storeId, storeName,
  }) => {
    const id = String(storeId);
    setSession((prev) => {
      if (!isCollectingDeliverySession(prev)) return prev;
      const exists = (prev.orders || []).some(
        (o) => (orderId && o.orderId === orderId) || String(o.storeId) === id,
      );
      if (exists) return prev;
      return {
        ...prev,
        orders: [
          ...(prev.orders || []),
          {
            orderId: orderId || null,
            pendingOpId,
            storeId: id,
            storeName: storeName || '',
            confirmedAt: Date.now(),
          },
        ],
      };
    });
  }, []);

  /** @deprecated use attachConfirmedOrder */
  const attachOrder = useCallback((storeId) => {
    attachConfirmedOrder({ storeId, storeName: '' });
  }, [attachConfirmedOrder]);

  const markSessionSubmitted = useCallback(() => {
    setSession((prev) => (prev ? { ...prev, submitted: true, phase: 'completed' } : prev));
  }, []);

  const beginPaymentPhase = useCallback(() => {
    setSession((prev) => (prev ? { ...prev, phase: 'payment' } : prev));
  }, []);

  const updateDeliveryDetails = useCallback((patch) => {
    setSession((prev) => {
      if (!isCollectingDeliverySession(prev)) return prev;
      return {
        ...prev,
        deliveryAddress: patch.deliveryAddress !== undefined
          ? String(patch.deliveryAddress || '').trim()
          : (prev.deliveryAddress || ''),
        deliveryPhone: patch.deliveryPhone !== undefined
          ? String(patch.deliveryPhone || '').trim()
          : (prev.deliveryPhone || ''),
      };
    });
  }, []);

  const clearSession = useCallback(() => {
    setSession(null);
    clearStoredSession();
  }, []);

  const value = useMemo(
    () => ({
      session,
      hasActiveSession,
      confirmedOrderCount,
      deliveryOrderCount: confirmedOrderCount,
      storeCount,
      estimatedCost,
      feeBreakdown,
      showConfirmBar,
      shouldShowInfoDialog,
      dismissInfoDialog,
      startSession,
      changeCompany,
      attachConfirmedOrder,
      attachOrder,
      markSessionSubmitted,
      beginPaymentPhase,
      updateDeliveryDetails,
      clearSession,
      hydrateSessionCompany,
    }),
    [
      session,
      hasActiveSession,
      confirmedOrderCount,
      storeCount,
      estimatedCost,
      feeBreakdown,
      showConfirmBar,
      shouldShowInfoDialog,
      dismissInfoDialog,
      startSession,
      changeCompany,
      attachConfirmedOrder,
      attachOrder,
      markSessionSubmitted,
      beginPaymentPhase,
      updateDeliveryDetails,
      clearSession,
      hydrateSessionCompany,
    ],
  );

  return (
    <DeliverySessionContext.Provider value={value}>
      {children}
    </DeliverySessionContext.Provider>
  );
}

export function useDeliverySession() {
  const ctx = useContext(DeliverySessionContext);
  if (!ctx) {
    throw new Error('useDeliverySession must be used within DeliverySessionProvider');
  }
  return ctx;
}
