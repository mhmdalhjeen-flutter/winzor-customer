/** Customer-facing order status labels (Arabic). */
export const ORDER_STATUS_LABELS = {
  pending: 'قيد المراجعة',
  pending_review: 'قيد المراجعة',
  modification_requested: 'يحتاج تعديلاً',
  needs_modification: 'يحتاج تعديلاً',
  store_accepted: 'تم التأكيد',
  confirmed: 'تم التأكيد',
  preparing: 'تم التأكيد',
  delivered_to_driver: 'تم التأكيد',
  delivered_to_customer: 'مكتمل',
  delivered: 'مكتمل',
  completed: 'مكتمل',
  rejected: 'مرفوض',
  cancelled: 'ملغى',
  completed_off_platform: 'مكتمل',
};

/** Grouped badge styles for the four main customer statuses. */
export const ORDER_STATUS_GROUP_STYLES = {
  pending_review: { label: 'قيد المراجعة', className: 'order-status-badge--pending_review' },
  needs_modification: { label: 'يحتاج تعديلاً', className: 'order-status-badge--needs_modification' },
  confirmed: { label: 'تم التأكيد', className: 'order-status-badge--confirmed' },
  rejected: { label: 'مرفوض', className: 'order-status-badge--rejected' },
  completed: { label: 'مكتمل', className: 'order-status-badge--completed' },
  cancelled: { label: 'ملغى', className: 'order-status-badge--cancelled' },
};

export const ORDER_STATUS_COLORS = {
  pending: { bg: 'bg-amber-100', text: 'text-amber-800' },
  pending_review: { bg: 'bg-amber-100', text: 'text-amber-800' },
  modification_requested: { bg: 'bg-orange-100', text: 'text-orange-800' },
  needs_modification: { bg: 'bg-orange-100', text: 'text-orange-800' },
  store_accepted: { bg: 'bg-blue-100', text: 'text-blue-800' },
  confirmed: { bg: 'bg-blue-100', text: 'text-blue-800' },
  preparing: { bg: 'bg-blue-100', text: 'text-blue-800' },
  delivered_to_driver: { bg: 'bg-blue-100', text: 'text-blue-800' },
  delivered_to_customer: { bg: 'bg-emerald-100', text: 'text-emerald-800' },
  delivered: { bg: 'bg-emerald-100', text: 'text-emerald-800' },
  completed: { bg: 'bg-emerald-100', text: 'text-emerald-800' },
  rejected: { bg: 'bg-red-100', text: 'text-red-800' },
  cancelled: { bg: 'bg-gray-100', text: 'text-gray-600' },
  completed_off_platform: { bg: 'bg-emerald-100', text: 'text-emerald-800' },
};

export const ACTIVE_ORDER_STATUSES = new Set([
  'pending',
  'pending_review',
  'modification_requested',
  'needs_modification',
  'store_accepted',
  'confirmed',
  'preparing',
  'delivered_to_driver',
]);

export const PAYMENT_STATUS_LABELS = {
  unpaid: 'غير مدفوع',
  pending: 'بانتظار التأكيد',
  paid: 'مدفوع',
};

function resolveStatusGroup(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'needs_modification' || s === 'modification_requested') return 'needs_modification';
  if (s === 'pending_review' || s === 'pending') return 'pending_review';
  if (['store_accepted', 'confirmed', 'preparing', 'delivered_to_driver'].includes(s)) return 'confirmed';
  if (s === 'rejected') return 'rejected';
  if (['delivered_to_customer', 'delivered', 'completed', 'completed_off_platform'].includes(s)) return 'completed';
  if (s === 'cancelled') return 'cancelled';
  return 'pending_review';
}

export function orderStatusLabel(status) {
  return ORDER_STATUS_LABELS[status] || ORDER_STATUS_LABELS[resolveStatusGroup(status)] || status || '—';
}

export function orderStatusGroup(status) {
  return resolveStatusGroup(status);
}

export function orderStatusGroupMeta(status) {
  const group = resolveStatusGroup(status);
  return ORDER_STATUS_GROUP_STYLES[group] || ORDER_STATUS_GROUP_STYLES.pending_review;
}

export function orderStatusColors(status) {
  return ORDER_STATUS_COLORS[status] || ORDER_STATUS_COLORS[resolveStatusGroup(status)] || ORDER_STATUS_COLORS.pending;
}

export function isActiveOrder(status) {
  return ACTIVE_ORDER_STATUSES.has(status) || ACTIVE_ORDER_STATUSES.has(resolveStatusGroup(status));
}

export function needsModification(order) {
  const status = order?.legacyStatus || order?.status;
  return status === 'modification_requested' || status === 'needs_modification';
}

/** Customer order-details page — one current status (display only). */
export const ORDER_CUSTOMER_STATUS_DISPLAY = {
  pending_review: {
    key: 'pending_review',
    emoji: '🟡',
    label: 'الطلب قيد المراجعة',
    tone: 'pending',
  },
  needs_modification: {
    key: 'needs_modification',
    emoji: '🟠',
    label: 'الطلب يحتاج تعديل',
    tone: 'modification',
  },
  store_confirmed: {
    key: 'store_confirmed',
    emoji: '🟢',
    label: 'تم تأكيد الطلب من المتجر',
    tone: 'confirmed',
  },
  with_driver: {
    key: 'with_driver',
    emoji: '🚚',
    label: 'الطلب مع السائق',
    tone: 'driver',
  },
  delivered: {
    key: 'delivered',
    emoji: '✓',
    label: 'الطلب مسلم',
    tone: 'delivered',
  },
  rejected: {
    key: 'rejected',
    emoji: '✕',
    label: 'الطلب مرفوض',
    tone: 'rejected',
  },
  cancelled: {
    key: 'cancelled',
    emoji: '✕',
    label: 'الطلب ملغى',
    tone: 'cancelled',
  },
};

const DELIVERED_STATUSES = new Set([
  'delivered_to_customer',
  'delivered',
  'completed',
  'completed_off_platform',
]);

const WITH_DRIVER_STATUSES = new Set([
  'ready_for_driver_pickup',
  'delivery_handover_complete',
  'delivered_to_driver',
]);

const WITH_DRIVER_SESSION_STATUSES = new Set([
  'driver_assigned',
  'out_for_delivery',
  'accepted',
]);

const STORE_CONFIRMED_STATUSES = new Set([
  'store_accepted',
  'confirmed',
  'preparing',
  'ready_for_delivery_pickup',
]);

/**
 * Resolve the single customer-facing status for order details UI.
 * Uses existing order status + delivery session data only.
 */
export function getOrderCustomerStatusDisplay(order) {
  const status = String(order?.legacyStatus || order?.status || 'pending').toLowerCase();
  const sessionStatus = String(order?.deliverySession?.status || '').toLowerCase();

  if (status === 'needs_modification' || status === 'modification_requested') {
    return ORDER_CUSTOMER_STATUS_DISPLAY.needs_modification;
  }

  if (DELIVERED_STATUSES.has(status) || sessionStatus === 'completed') {
    return ORDER_CUSTOMER_STATUS_DISPLAY.delivered;
  }

  if (WITH_DRIVER_STATUSES.has(status) || WITH_DRIVER_SESSION_STATUSES.has(sessionStatus)) {
    return ORDER_CUSTOMER_STATUS_DISPLAY.with_driver;
  }

  if (STORE_CONFIRMED_STATUSES.has(status)) {
    return ORDER_CUSTOMER_STATUS_DISPLAY.store_confirmed;
  }

  if (status === 'rejected') return ORDER_CUSTOMER_STATUS_DISPLAY.rejected;
  if (status === 'cancelled') return ORDER_CUSTOMER_STATUS_DISPLAY.cancelled;

  return ORDER_CUSTOMER_STATUS_DISPLAY.pending_review;
}
