/** Delivery method options for checkout. */

export const DELIVERY_METHODS = {
  NEARBY: 'nearby',
  PICKUP: 'pickup',
  DELIVERY: 'delivery',
};

/**
 * Base definitions. Labels for nearby/pickup come from store receiving settings.
 * Use getDeliveryMethodOptionsForStore() to filter by store toggles.
 */
export const DELIVERY_METHOD_OPTIONS = [
  {
    id: DELIVERY_METHODS.NEARBY,
    label: 'توصيل مجاني | أنا قريب من المتجر',
    description: 'أضف تفاصيل موقعك — المتجر يراجع موقعك ويقرر إن كان ضمن المناطق القريبة',
    requiresLocation: true,
    available: true,
    storeControlled: true,
    receivingKey: 'freeNearbyDelivery',
  },
  {
    id: DELIVERY_METHODS.PICKUP,
    label: 'استلام الطلب من المتجر',
    description: 'اطلب الآن، جهّز المتجر طلبك، ثم استلمه من المتجر دون انتظار أثناء التحضير',
    requiresLocation: false,
    available: true,
    storeControlled: true,
    receivingKey: 'storePickup',
  },
  {
    id: DELIVERY_METHODS.DELIVERY,
    label: 'التوصيل عبر الدليفري',
    description: 'توصيل عبر شركة دليفري — يمكن دمج عدة طلبات في رحلة واحدة',
    requiresLocation: false,
    available: true,
    storeControlled: false,
  },
];

/**
 * Resolve receiving toggles from store payload (defaults: both enabled).
 */
export function getStoreReceivingMethods(store) {
  const rm = store?.receivingMethods || {};
  return {
    freeNearbyDelivery: rm.freeNearbyDelivery?.enabled !== false,
    storePickup: rm.storePickup?.enabled !== false,
  };
}

export function getReceivingMethodNote(store, receivingKey) {
  if (!store || !receivingKey) return '';
  return String(store?.receivingMethods?.[receivingKey]?.note || '').trim();
}

/**
 * Delivery options visible to the customer for a given store.
 * Company delivery is always available (not store-controlled).
 * When store is missing (e.g. multi-store checkout), show all options.
 */
export function getDeliveryMethodOptionsForStore(store) {
  if (!store) return DELIVERY_METHOD_OPTIONS;

  const receiving = getStoreReceivingMethods(store);
  return DELIVERY_METHOD_OPTIONS.filter((opt) => {
    if (!opt.storeControlled) return true;
    if (opt.receivingKey === 'freeNearbyDelivery') return receiving.freeNearbyDelivery;
    if (opt.receivingKey === 'storePickup') return receiving.storePickup;
    return true;
  }).map((opt) => ({
    ...opt,
    storeNote: opt.receivingKey ? getReceivingMethodNote(store, opt.receivingKey) : '',
  }));
}

export function getEnabledDeliveryMethodIds(store) {
  return getDeliveryMethodOptionsForStore(store).map((o) => o.id);
}

/** Payment method identifiers — prepared for future order API. */
export const PAYMENT_METHODS = {
  CASH_ON_DELIVERY: 'cash_on_delivery',
  SELLER_AGREEMENT: 'seller_agreement',
  BANK_PALESTINE: 'bank_palestine',
  PALPAY: 'palpay',
  JAWWAL_PAY: 'jawwal_pay',
};

export const PAYMENT_METHOD_OPTIONS = [
  {
    id: PAYMENT_METHODS.CASH_ON_DELIVERY,
    label: 'الدفع عند التوصيل',
    description: 'ادفع نقداً عند استلام طلبك',
    available: true,
    digital: false,
  },
  {
    id: PAYMENT_METHODS.SELLER_AGREEMENT,
    label: 'الاتفاق مع البائع',
    description: 'اتفاق مخصص على طريقة الدفع بين الزبون والمتجر',
    available: true,
    digital: false,
  },
  {
    id: PAYMENT_METHODS.BANK_PALESTINE,
    label: 'بنك فلسطين',
    description: 'حوّل المبلغ ثم أرفق إثبات التحويل',
    available: true,
    digital: true,
  },
  {
    id: PAYMENT_METHODS.PALPAY,
    label: 'PalPay',
    description: 'ادفع عبر PalPay وأرفق إثبات التحويل',
    available: true,
    digital: true,
  },
  {
    id: PAYMENT_METHODS.JAWWAL_PAY,
    label: 'Jawwal Pay',
    description: 'ادفع عبر Jawwal Pay وأرفق إثبات التحويل',
    available: true,
    digital: true,
  },
];

export function createDefaultCheckoutDraft(customerNotes = '') {
  return {
    customerNotes,
    deliveryMethod: DELIVERY_METHODS.NEARBY,
    locationDetails: '',
    paymentMethod: PAYMENT_METHODS.CASH_ON_DELIVERY,
    paymentNotes: '',
    transferProofUrl: '',
    transferProofPreview: '',
    transferSenderName: '',
    transferContactNumber: '',
    transferReferenceNumber: '',
    transferNote: '',
  };
}

export function getDeliveryMethodLabel(methodId) {
  if (methodId === 'nearby_store') {
    return DELIVERY_METHOD_OPTIONS.find((o) => o.id === DELIVERY_METHODS.NEARBY)?.label
      || 'توصيل مجاني | أنا قريب من المتجر';
  }
  return DELIVERY_METHOD_OPTIONS.find((o) => o.id === methodId)?.label || methodId || '—';
}

export function getPaymentMethodLabel(methodId) {
  return PAYMENT_METHOD_OPTIONS.find((o) => o.id === methodId)?.label || methodId || '—';
}
