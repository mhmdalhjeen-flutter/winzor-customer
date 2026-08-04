import { useMemo } from 'react';
import useCartSummary from './useCartSummary';

/** True when the customer still has items in cart awaiting checkout. */
export default function useHasUnconfirmedCart({ enabled = true } = {}) {
  const { data: cartStats } = useCartSummary({ enabled });

  return useMemo(
    () => Boolean(cartStats && !cartStats.isEmpty && cartStats.storeCount > 0),
    [cartStats],
  );
}
