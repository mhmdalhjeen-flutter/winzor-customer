import { absoluteUrl } from '../config/seo';

export const STORE_QR_SOURCE = 'store-qr';

/** Canonical public store page URL used for sharing and QR codes. */
export function buildStorePublicUrl(store) {
  const id = store?._id || store?.id;
  if (!id) return null;
  return absoluteUrl(`/store/${id}`);
}

/** Store QR destination — same store page, marked as a QR scan. */
export function buildStoreQrUrl(store) {
  const id = store?._id || store?.id;
  if (!id) return null;
  return absoluteUrl(`/store/${id}?src=${STORE_QR_SOURCE}`);
}
