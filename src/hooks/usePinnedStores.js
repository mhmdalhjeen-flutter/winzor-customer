import { useCallback, useSyncExternalStore } from 'react';
import {
  getPinnedStores,
  isStorePinned,
  subscribePinnedStores,
  togglePinnedStore,
} from '../utils/pinnedStores';

export default function usePinnedStores() {
  const pinned = useSyncExternalStore(
    subscribePinnedStores,
    getPinnedStores,
    getPinnedStores,
  );

  const togglePin = useCallback((store) => {
    togglePinnedStore(store);
  }, []);

  const checkPinned = useCallback(
    (storeId) => isStorePinned(storeId),
    [pinned],
  );

  return {
    pinned,
    pinnedIds: pinned.map((item) => item.id),
    togglePin,
    isPinned: checkPinned,
  };
}
