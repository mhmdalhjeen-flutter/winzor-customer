import { getOrderItemSubtotal } from './orderHelpers';
import { orderStatusLabel } from './orderStatus';

export function getUnavailableItemsFromOrder(order) {
  const mod = order?.modificationRequest;
  if (!mod) return [];

  if (mod.unavailableItems?.length) {
    return mod.unavailableItems;
  }

  const indexes = new Set((mod.unavailableItemIndexes || []).map(Number));
  return (order?.items || [])
    .map((item, idx) => (indexes.has(idx) ? { ...item, index: idx } : null))
    .filter(Boolean);
}

export function summarizeUnavailableItems(items = []) {
  const names = items.map((item) => item.name || item.productName || 'منتج');
  const preview = names.slice(0, 2).join(' · ');
  const extra = names.length > 2 ? ` +${names.length - 2}` : '';
  return preview ? `${preview}${extra}` : 'منتجات غير متوفرة';
}

export function getReplacementBudget(order, unavailableItems = []) {
  const mod = order?.modificationRequest;
  if (mod?.availableReplacementAmount != null) {
    return mod.availableReplacementAmount;
  }
  return unavailableItems.reduce((sum, item) => sum + getOrderItemSubtotal(item), 0);
}

export function getModificationStatusLabel(order) {
  return orderStatusLabel(order?.legacyStatus || order?.status);
}
