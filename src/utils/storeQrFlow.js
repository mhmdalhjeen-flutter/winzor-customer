import { STORE_QR_SOURCE } from './storePublicUrl';

export const PENDING_STORE_QR_KEY = 'pendingStoreQr';

const STORE_ID_RE = /^[a-fA-F0-9]{24}$/;

export function isValidStoreId(value) {
  return STORE_ID_RE.test(String(value || ''));
}

export function isStoreQrSource(searchParams) {
  return searchParams?.get?.('src') === STORE_QR_SOURCE;
}

export function savePendingStoreQr(storeId) {
  if (!isValidStoreId(storeId)) return;
  try {
    sessionStorage.setItem(
      PENDING_STORE_QR_KEY,
      JSON.stringify({ storeId: String(storeId), source: STORE_QR_SOURCE }),
    );
  } catch {
    /* ignore */
  }
}

export function peekPendingStoreQr() {
  try {
    const raw = sessionStorage.getItem(PENDING_STORE_QR_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!isValidStoreId(parsed?.storeId)) return null;
    if (parsed.source && parsed.source !== STORE_QR_SOURCE) return null;
    return { storeId: String(parsed.storeId), source: STORE_QR_SOURCE };
  } catch {
    return null;
  }
}

export function isPendingStoreQrFor(storeId) {
  const pending = peekPendingStoreQr();
  return Boolean(pending && String(pending.storeId) === String(storeId));
}

export function clearPendingStoreQr() {
  try {
    sessionStorage.removeItem(PENDING_STORE_QR_KEY);
  } catch {
    /* ignore */
  }
}

export function getStoreQrReturnPath(storeId) {
  if (!isValidStoreId(storeId)) return '';
  return `/store/${storeId}?src=${STORE_QR_SOURCE}`;
}

export function completePendingStoreQr(navigate) {
  const pending = peekPendingStoreQr();
  if (!pending?.storeId) return false;
  navigate(getStoreQrReturnPath(pending.storeId), { replace: true });
  return true;
}
