const PRE_CONFIRM_STATUSES = new Set([
  'pending',
  'pending_review',
  'modification_requested',
  'needs_modification',
]);

function hasAssignedDriver(order) {
  const delivery = order?.deliverySession;
  return Boolean(
    delivery?.assignedDriver?.driverId
    || delivery?.assignedDriver?.name
    || order?.deliveryDriverPhone
    || order?.deliveryDriverName,
  );
}

function isDeliveryOrder(order) {
  const method = String(order?.deliveryMethod || '').toLowerCase();
  return method === 'delivery' || Boolean(order?.deliveryGroupId);
}

function isStoreConfirmed(order) {
  const status = String(order?.legacyStatus || order?.status || '').toLowerCase();
  return !PRE_CONFIRM_STATUSES.has(status);
}

/**
 * Resolve who the customer should contact for an order.
 * @returns {{ role, title, phone, chatUserId, chatLabel, phoneLabel, chatLabelAction } | null}
 */
export function getOrderContactTarget(order) {
  if (!order) return null;

  const store = order.store && typeof order.store === 'object' ? order.store : null;
  const delivery = order.deliverySession;
  const storeOwnerId = store?.owner?._id || store?.owner || null;

  if (isDeliveryOrder(order) && isStoreConfirmed(order) && hasAssignedDriver(order)) {
    const phone = order.deliveryDriverPhone
      || delivery?.driverPhone
      || delivery?.assignedDriver?.phone
      || '';
    const chatUserId = order.deliveryDriverChatUserId
      || delivery?.assignedDriver?.userId
      || null;
    const name = order.deliveryDriverName
      || delivery?.driverName
      || delivery?.assignedDriver?.name
      || 'السائق';

    if (!phone && !chatUserId) return null;

    return {
      role: 'driver',
      title: 'التواصل مع السائق',
      phone,
      chatUserId: chatUserId ? String(chatUserId) : null,
      chatLabel: name,
      phoneLabel: 'اتصال هاتفي',
      chatLabelAction: 'التواصل عبر التطبيق',
    };
  }

  if (isDeliveryOrder(order) && isStoreConfirmed(order) && (order.deliveryGroupId || delivery)) {
    const phone = order.deliveryCompanyPhone
      || delivery?.companyPhone
      || '';
    const chatUserId = order.deliveryCompanyChatUserId || delivery?.companyChatUserId || null;
    const name = order.deliveryCompanyName
      || delivery?.companyName
      || 'شركة التوصيل';

    if (!phone && !chatUserId) return null;

    return {
      role: 'company',
      title: 'التواصل مع شركة الدلفري',
      phone,
      chatUserId: chatUserId ? String(chatUserId) : null,
      chatLabel: name,
      phoneLabel: 'اتصال هاتفي',
      chatLabelAction: 'التواصل عبر التطبيق',
    };
  }

  const phone = store?.phone || store?.whatsapp || '';
  const chatUserId = storeOwnerId ? String(storeOwnerId) : null;
  const name = order.storeName || store?.name || 'البائع';

  if (!phone && !chatUserId) return null;

  return {
    role: 'seller',
    title: 'التواصل مع البائع',
    phone,
    chatUserId,
    chatLabel: name,
    phoneLabel: 'اتصال هاتفي',
    chatLabelAction: 'التواصل عبر التطبيق',
  };
}

export function phoneDialHref(phone) {
  if (!phone) return null;
  const digits = String(phone).replace(/[^\d+]/g, '');
  return digits ? `tel:${digits}` : null;
}
