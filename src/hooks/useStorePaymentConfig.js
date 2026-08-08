/**
 * The store's enabled payment methods and their account details.
 *
 * Checkout used to read this off `GET /stores/:id`, which also loads the whole
 * catalogue, ranks offers and records a visit — seconds of work for two fields.
 * This asks the dedicated endpoint instead, and falls back to a store object
 * that already carries the settings so a warm cache renders with no request.
 */

import { useQuery } from '@tanstack/react-query';
import api from '../api/axios';
import { queryKeys } from '../lib/queryClient';
import { getStoreEnabledPaymentMethods } from '../utils/storePaymentHelpers';

export async function fetchStorePaymentConfig(storeId) {
  const { data } = await api.get(`/stores/${storeId}/payment-methods/active`);
  return {
    paymentSettings: data?.paymentSettings || {},
    enabledPaymentMethods: data?.enabledPaymentMethods || [],
  };
}

function fromStore(store) {
  if (!store) return null;

  // Only trust a store object that already carries real payment configuration.
  // An empty `paymentSettings: {}` from a cart snapshot must not block the
  // dedicated request, or checkout waits forever with no methods.
  const enabled = getStoreEnabledPaymentMethods(store);
  const hasSettings = Boolean(
    store.paymentSettings
    && Object.keys(store.paymentSettings).length > 0,
  );
  const hasList = Array.isArray(store.enabledPaymentMethods)
    && store.enabledPaymentMethods.length > 0;

  if (!hasSettings && !hasList && !enabled.length) return null;

  return {
    paymentSettings: store.paymentSettings || {},
    enabledPaymentMethods: enabled.length
      ? enabled
      : (store.enabledPaymentMethods || []),
  };
}

/**
 * @param {string} storeId
 * @param {{ store?: object|null, enabled?: boolean }} [options] `store` is used
 *   as an immediate answer when it already carries payment settings.
 * @returns {{ config: object|null, enabledMethods: string[], isLoading: boolean }}
 */
export default function useStorePaymentConfig(storeId, { store = null, enabled = true } = {}) {
  const fromCachedStore = fromStore(store);

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.storePaymentConfig(storeId),
    queryFn: () => fetchStorePaymentConfig(storeId),
    enabled: Boolean(storeId) && enabled && !fromCachedStore,
    // Payment configuration changes rarely; re-asking on every checkout visit
    // is what made the methods feel slow.
    staleTime: 10 * 60 * 1000,
  });

  const config = fromCachedStore || data || null;

  return {
    config,
    enabledMethods: config?.enabledPaymentMethods || [],
    isLoading: !config && isLoading,
  };
}
