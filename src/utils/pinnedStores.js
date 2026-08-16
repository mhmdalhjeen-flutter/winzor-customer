import { parseStoredJson } from './safeStorage';

const STORAGE_KEY = 'winzor-pinned-stores-v1';
const MAX_PINNED = 40;

const listeners = new Set();

function notify() {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      /* ignore listener errors */
    }
  });
}

function loadAll() {
  const list = parseStoredJson(STORAGE_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveAll(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_PINNED)));
    notify();
  } catch {
    /* storage full */
  }
}

function normalizeSnapshot(store) {
  if (!store) return null;
  const id = String(store._id || store.id || '');
  if (!id) return null;

  return {
    id,
    pinnedAt: Date.now(),
    name: store.name || '',
    logo: store.logo || '',
    region: store.region || '',
    subRegion: store.subRegion || '',
    ratingAvg: store.ratingAvg || 0,
    isVerifiedStore: Boolean(store.isVerifiedStore),
    membershipStatus: store.membershipStatus || null,
  };
}

export function getPinnedStores() {
  return loadAll()
    .filter((item) => item?.id)
    .sort((a, b) => (b.pinnedAt || 0) - (a.pinnedAt || 0));
}

export function subscribePinnedStores(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function isStorePinned(storeId) {
  if (!storeId) return false;
  const id = String(storeId);
  return loadAll().some((item) => item.id === id);
}

export function togglePinnedStore(store) {
  const snapshot = normalizeSnapshot(store);
  if (!snapshot) return getPinnedStores();

  const list = loadAll();
  const index = list.findIndex((item) => item.id === snapshot.id);

  if (index >= 0) {
    list.splice(index, 1);
  } else {
    list.unshift(snapshot);
  }

  saveAll(list);
  return getPinnedStores();
}

export function unpinStore(storeId) {
  if (!storeId) return getPinnedStores();
  const id = String(storeId);
  saveAll(loadAll().filter((item) => item.id !== id));
  return getPinnedStores();
}
