import {
  resolveImageUrl,
  resolveOfferImage,
  resolveProductImage,
  storeLogoPlaceholder,
} from './mediaUrl';
import { BRAND_LOGO_128 } from './brandAssets';

/** Default thumbnail when no category item has a displayable image. */
export const STORE_CATEGORY_FALLBACK_IMAGE = BRAND_LOGO_128;

const THUMB_OPTS = { width: 120 };

function isCatalogItemAvailable(item) {
  return item?.isActive !== false;
}

/** Collect raw image sources in order — supports optional `images[]` then primary `image`. */
function collectItemImageSources(item) {
  const sources = [];
  if (Array.isArray(item?.images)) {
    item.images.forEach((entry) => {
      if (typeof entry === 'string' && entry.trim()) sources.push(entry.trim());
    });
  }
  if (typeof item?.image === 'string' && item.image.trim()) {
    sources.push(item.image.trim());
  }
  return sources;
}

function resolveCatalogItemImage(item, itemType, options = THUMB_OPTS) {
  if (!item) return null;

  for (const src of collectItemImageSources(item)) {
    const url = resolveImageUrl(src, options);
    if (url) return url;
  }

  if (itemType === 'offer') return resolveOfferImage(item, options);
  return resolveProductImage(item, options);
}

/**
 * Pick the first valid image from an ordered list of catalog items.
 * Items should already be in application display order (offers, then products).
 */
export function pickFirstCategoryItemImage(catalogItems = [], options = THUMB_OPTS) {
  for (const entry of catalogItems) {
    const item = entry?.item ?? entry;
    const itemType = entry?.itemType
      || (item?.title != null ? 'offer' : 'product');
    if (!isCatalogItemAvailable(item)) continue;
    const url = resolveCatalogItemImage(item, itemType, options);
    if (url) return url;
  }
  return null;
}

/** Build categoryId → representative image URL from store catalog sections. */
export function buildStoreCategoryImageMap(catalogSections = [], options = THUMB_OPTS) {
  const map = new Map();

  catalogSections.forEach((section) => {
    const orderedItems = [
      ...(section.offers || []).map((item) => ({ item, itemType: 'offer' })),
      ...(section.products || []).map((item) => ({ item, itemType: 'product' })),
    ];
    const image = pickFirstCategoryItemImage(orderedItems, options) || STORE_CATEGORY_FALLBACK_IMAGE;
    map.set(String(section.categoryId), image);
  });

  return map;
}

/** Resolve image for a category chip — map lookup with fallback. */
export function getStoreCategoryImage(categoryId, imageMap, fallback = STORE_CATEGORY_FALLBACK_IMAGE) {
  if (categoryId == null || categoryId === '') {
    return fallback;
  }
  return imageMap?.get(String(categoryId)) || fallback;
}

/** First representative image across all sections (for the "الكل" chip). */
export function pickAllCategoriesImage(catalogSections = [], store = null, options = THUMB_OPTS) {
  for (const section of catalogSections) {
    const orderedItems = [
      ...(section.offers || []).map((item) => ({ item, itemType: 'offer' })),
      ...(section.products || []).map((item) => ({ item, itemType: 'product' })),
    ];
    const url = pickFirstCategoryItemImage(orderedItems, options);
    if (url) return url;
  }
  return storeLogoPlaceholder(store) || STORE_CATEGORY_FALLBACK_IMAGE;
}
