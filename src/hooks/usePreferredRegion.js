import { useCallback, useEffect, useMemo, useState } from 'react';
import { getEffectiveRegionId } from '../utils/regionTree';
import {
  getPreferredRegion,
  savePreferredRegion,
  subscribePreferredRegion,
} from '../utils/preferredRegion';

/**
 * App-wide Preferred Region — shared by Offers and Stores.
 */
export function usePreferredRegion() {
  const [pathIds, setPathIds] = useState(() => getPreferredRegion()?.pathIds || []);

  useEffect(() => subscribePreferredRegion((next) => {
    setPathIds(next || []);
  }), []);

  const save = useCallback((nextPathIds) => {
    const normalized = Array.isArray(nextPathIds) ? nextPathIds.map(String) : [];
    savePreferredRegion(normalized);
    setPathIds(normalized);
  }, []);

  const clear = useCallback(() => {
    savePreferredRegion([]);
    setPathIds([]);
  }, []);

  const regionId = useMemo(() => getEffectiveRegionId(pathIds), [pathIds]);
  const hasRegion = pathIds.length > 0;

  return {
    pathIds,
    regionId,
    hasRegion,
    save,
    clear,
  };
}

export default usePreferredRegion;
