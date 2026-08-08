import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import { queryKeys } from '../lib/queryClient';

import { readGuestCart } from '../utils/guestCartService';
import { applyPendingCartLines } from '../utils/cartMutations';
import { isNetworkError } from '../utils/cartActions';
import { isBrowserOnline } from '../offline/networkStatus';
import { getPendingCartLineOps } from '../offline/pendingOrdersQueue';
import { readCartSnapshot, saveCartSnapshot } from '../offline/offlineCart';

export function computeCartStats(cart) {
  const containers = cart?.containers || [];
  let itemCount = 0;
  let productLines = 0;

  for (const c of containers) {
    for (const row of c.items || []) {
      productLines += 1;
      itemCount += row.quantity || 0;
    }
  }

  return {
    containers,
    storeCount: containers.length,
    itemCount,
    productLines,
    grandTotal: cart?.total ?? 0,
    isEmpty: containers.length === 0,
  };
}

/**
 * Fetch the cart, falling back to the local snapshot with no connection.
 * Queued offline edits are re-projected on top of the server cart so a
 * refetch during sync never appears to throw the customer's work away.
 */
async function loadCart(isAuth) {
  if (!isAuth) return readGuestCart();

  const pending = await getPendingCartLineOps();

  if (!isBrowserOnline()) {
    return applyPendingCartLines(await readCartSnapshot(), pending);
  }

  try {
    const { data } = await api.get('/cart');
    saveCartSnapshot(data);
    return pending.length ? applyPendingCartLines(data, pending) : data;
  } catch (err) {
    // Offline is a supported state, not a cart error.
    if (isNetworkError(err)) {
      return applyPendingCartLines(await readCartSnapshot(), pending);
    }
    throw err;
  }
}

export default function useCartSummary(options = {}) {
  const { enabled: enabledOption = true } = options;
  const { isAuth } = useAuth();

  return useQuery({
    queryKey: queryKeys.cart,
    queryFn: () => loadCart(isAuth),
    enabled: enabledOption,
    staleTime: 10 * 1000,
    select: (data) => ({
      raw: data,
      ...computeCartStats(data),
    }),
  });
}
