import { API_URL } from '../lib/apiUrl';

const ABSOLUTE_SRC_RE = /^(https?:|data:|blob:)/i;
const CLOUDINARY_HOST_RE = /^(https?:)?\/\/res\.cloudinary\.com\//i;
const HEAVY_REMOTE_HOST_RE =
  /(fbcdn\.net|facebook\.com|cdninstagram\.com|googleusercontent\.com|gstatic\.com|ggpht\.com)/i;

/**
 * Display-only image optimizer.
 *
 * Production Home LCP is the first offer card <img>. Catalog images are often
 * Facebook CDN (fbcdn.net) / Google thumbs — NOT Cloudinary uploads. Rewriting
 * `/upload/` transforms does nothing for those hosts.
 *
 * Strategy (does not change API/DB fields):
 * 1. Native Cloudinary delivery → f_auto,q_auto,c_limit,w_*
 * 2. Else if VITE_CLOUDINARY_CLOUD_NAME → image/fetch with same transforms
 * 3. Else Facebook CDN → smaller ctp/stp size params
 * 4. Else heavy remotes → wsrv.nl resize proxy (webp)
 */

const CLOUD_NAME = String(import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '').trim();

export function isCloudinaryUrl(url) {
  if (!url || typeof url !== 'string') return false;
  return CLOUDINARY_HOST_RE.test(url) && /\/(upload|fetch)\//i.test(url);
}

function buildTransformSegment(options = {}) {
  const parts = ['f_auto', 'q_auto', 'c_limit'];
  if (options.width) parts.push(`w_${Number(options.width)}`);
  if (options.height) parts.push(`h_${Number(options.height)}`);
  if (options.crop) parts.push(`c_${options.crop}`);
  return parts.join(',');
}

function optimizeCloudinaryUploadUrl(url, options = {}) {
  const marker = '/upload/';
  const idx = url.indexOf(marker);
  if (idx === -1) return url;

  const prefix = url.slice(0, idx + marker.length);
  let rest = url.slice(idx + marker.length);

  const slash = rest.indexOf('/');
  const firstSeg = slash === -1 ? rest : rest.slice(0, slash);
  const isVersion = /^v\d+$/i.test(firstSeg);
  const looksLikeTransform =
    !isVersion &&
    firstSeg.length > 0 &&
    (/^[^/]*_/i.test(firstSeg) || firstSeg.includes(','));

  if (looksLikeTransform) {
    rest = slash === -1 ? '' : rest.slice(slash + 1);
  }
  if (!rest) return url;

  return `${prefix}${buildTransformSegment(options)}/${rest}`;
}

function buildWeservUrl(url, width = 600) {
  const w = Math.max(160, Math.min(Number(width) || 600, 600));
  const params = new URLSearchParams({
    url: url.replace(/^https?:\/\//i, ''),
    w: String(w),
    q: '70',
    output: 'webp',
    fit: 'inside',
  });
  return `https://wsrv.nl/?${params.toString()}`;
}

function buildCloudinaryFetchUrl(url, options = {}) {
  if (!CLOUD_NAME) return null;
  const transforms = buildTransformSegment(options);
  return `https://res.cloudinary.com/${CLOUD_NAME}/image/fetch/${transforms}/${encodeURIComponent(url)}`;
}

/**
 * Master display optimizer for absolute image URLs.
 * @param {string} url
 * @param {{ width?: number, height?: number, crop?: string }} [options]
 */
export function optimizeRemoteImageUrl(url, options = {}) {
  if (!url || typeof url !== 'string') return url;
  const trimmed = url.trim();
  if (!trimmed || /^(data:|blob:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/brand/')) return trimmed;

  const width = options.width || 600;
  const opts = { ...options, width };

  if (CLOUDINARY_HOST_RE.test(trimmed) && trimmed.includes('/upload/')) {
    return optimizeCloudinaryUploadUrl(trimmed, opts);
  }
  if (CLOUDINARY_HOST_RE.test(trimmed) && trimmed.includes('/fetch/')) {
    return trimmed;
  }

  if (!/^https?:\/\//i.test(trimmed)) return trimmed;

  const viaCloudinary = buildCloudinaryFetchUrl(trimmed, opts);
  if (viaCloudinary) return viaCloudinary;

  // Facebook/Google/Instagram originals are the Home LCP weight — always resize when
  // Cloudinary fetch is unavailable (FB ctp/stp alone is not reliable for byte savings).
  if (HEAVY_REMOTE_HOST_RE.test(trimmed)) {
    return buildWeservUrl(trimmed, width);
  }

  return trimmed;
}

/** @deprecated Prefer optimizeRemoteImageUrl — kept so existing imports keep working. */
export function optimizeCloudinaryUrl(url, options = {}) {
  return optimizeRemoteImageUrl(url, options);
}

export function cloudinarySrcSet(url, widths = [300, 600]) {
  if (!url || typeof url !== 'string') return undefined;
  if (
    !CLOUDINARY_HOST_RE.test(url) &&
    !CLOUD_NAME &&
    !HEAVY_REMOTE_HOST_RE.test(url)
  ) {
    return undefined;
  }
  return widths
    .map((w) => `${optimizeRemoteImageUrl(url, { width: w })} ${w}w`)
    .join(', ');
}

export function resolveImageUrl(src, options = {}) {
  if (!src || typeof src !== 'string') return null;
  const trimmed = src.trim();
  if (!trimmed) return null;

  if (ABSOLUTE_SRC_RE.test(trimmed)) {
    if (/^(data:|blob:)/i.test(trimmed)) return trimmed;
    return optimizeRemoteImageUrl(trimmed, options);
  }

  const base = API_URL.replace(/\/+$/, '');
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${path}`;
}

export const resolveMediaSrc = resolveImageUrl;

export function resolveOfferImage(offer, options = {}) {
  if (!offer) return null;
  const direct = resolveImageUrl(offer.image, options);
  if (direct) return direct;
  if (offer.hasImage && offer._id) {
    return resolveImageUrl(`/offers/${offer._id}/image`, options);
  }
  return null;
}

export function resolveProductImage(product, options = {}) {
  if (!product) return null;
  const direct = resolveImageUrl(product.image, options);
  if (direct) return direct;
  if (product.hasImage && product._id) {
    return resolveImageUrl(`/products/${product._id}/image`, options);
  }
  return null;
}

export function resolveStoreLogo(store, options = {}) {
  if (!store) return null;
  const opts = { width: 64, ...options };
  const direct = resolveImageUrl(store.logo, opts);
  if (direct) return direct;
  if (store.hasLogo && store._id) {
    return resolveImageUrl(`/stores/${store._id}/logo`, opts);
  }
  return null;
}

export function resolveStoreCover(store, options = {}) {
  if (!store) return null;
  const opts = { width: 800, ...options };
  const direct = resolveImageUrl(store.coverImage, opts);
  if (direct) return direct;
  if (store.hasCoverImage && store._id) {
    return resolveImageUrl(`/stores/${store._id}/cover`, opts);
  }
  return null;
}

export function storeLogoPlaceholder(store) {
  const name = encodeURIComponent(store?.name || 'S');
  return `https://ui-avatars.com/api/?name=${name}&background=6366f1&color=fff&size=128`;
}

export default resolveImageUrl;
