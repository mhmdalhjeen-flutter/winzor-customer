import { absoluteUrl } from '../config/seo';

/** Canonical public store page URL used for sharing and QR codes. */
export function buildStorePublicUrl(store) {
  const id = store?._id || store?.id;
  if (!id) return null;
  return absoluteUrl(`/store/${id}`);
}
