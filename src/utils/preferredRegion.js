import { parseStoredJson } from './safeStorage';

const STORAGE_KEY = 'preferredRegion';
const LEGACY_KEY = 'homeNearbyOffersRegion';
const CHANGE_EVENT = 'preferred-region-changed';

function normalizePathIds(pathIds) {
  if (!Array.isArray(pathIds) || !pathIds.length) return null;
  return pathIds.map(String).filter(Boolean);
}

function readRaw() {
  const stored = parseStoredJson(STORAGE_KEY, null);
  const pathIds = normalizePathIds(stored?.pathIds);
  if (pathIds) {
    return { pathIds, updatedAt: stored.updatedAt };
  }

  // Migrate legacy nearby-offers key once
  const legacy = parseStoredJson(LEGACY_KEY, null);
  const legacyPath = normalizePathIds(legacy?.pathIds);
  if (legacyPath) {
    const next = { pathIds: legacyPath, updatedAt: legacy.updatedAt || Date.now() };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      localStorage.removeItem(LEGACY_KEY);
    } catch {
      /* storage unavailable */
    }
    return next;
  }

  return null;
}

/** @returns {{ pathIds: string[], updatedAt?: number } | null} */
export function getPreferredRegion() {
  return readRaw();
}

/** @param {string[]} pathIds */
export function savePreferredRegion(pathIds) {
  const normalized = normalizePathIds(pathIds);
  try {
    if (!normalized) {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_KEY);
    } else {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ pathIds: normalized, updatedAt: Date.now() }),
      );
      localStorage.removeItem(LEGACY_KEY);
    }
  } catch {
    /* storage unavailable */
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, {
      detail: { pathIds: normalized || [] },
    }));
  }
}

/** Subscribe to Preferred Region changes (same-tab + storage). Returns unsubscribe. */
export function subscribePreferredRegion(listener) {
  if (typeof window === 'undefined') return () => {};

  const onCustom = (e) => {
    listener(normalizePathIds(e?.detail?.pathIds) || []);
  };
  const onStorage = (e) => {
    if (e.key !== STORAGE_KEY && e.key !== LEGACY_KEY) return;
    listener(getPreferredRegion()?.pathIds || []);
  };

  window.addEventListener(CHANGE_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

// Backward-compatible aliases during migration
export const getNearbyOffersRegion = getPreferredRegion;
export const saveNearbyOffersRegion = savePreferredRegion;
