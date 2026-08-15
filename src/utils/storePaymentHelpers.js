import { PAYMENT_METHODS } from './checkoutConstants';

/** Order API ids → store payment settings ids. */
const ORDER_TO_STORE_PAYMENT_METHOD = {
  bank: PAYMENT_METHODS.BANK_PALESTINE,
  bank_palestine: PAYMENT_METHODS.BANK_PALESTINE,
  transfer: PAYMENT_METHODS.BANK_PALESTINE,
  palpay: PAYMENT_METHODS.PALPAY,
  jawwal_pay: PAYMENT_METHODS.JAWWAL_PAY,
};

/** Store payment settings ids → order API ids. */
const STORE_TO_ORDER_PAYMENT_METHOD = {
  [PAYMENT_METHODS.BANK_PALESTINE]: 'bank',
  [PAYMENT_METHODS.PALPAY]: 'palpay',
  [PAYMENT_METHODS.JAWWAL_PAY]: 'jawwal_pay',
};

const PAYMENT_SETTING_KEYS = {
  [PAYMENT_METHODS.CASH_ON_DELIVERY]: 'cashOnDelivery',
  [PAYMENT_METHODS.SELLER_AGREEMENT]: 'agreementWithStore',
  [PAYMENT_METHODS.BANK_PALESTINE]: 'bankPalestine',
  [PAYMENT_METHODS.PALPAY]: 'palPay',
  [PAYMENT_METHODS.JAWWAL_PAY]: 'jawwalPay',
};

/** Map order paymentMethod (`bank`) to store UI id (`bank_palestine`). */
export function normalizeOrderPaymentMethod(method) {
  const key = String(method || '').trim().toLowerCase();
  return ORDER_TO_STORE_PAYMENT_METHOD[key] || method || '';
}

/** Map store UI id to the value stored on orders / sent to resolve-modification. */
export function toApiPaymentMethod(method) {
  const storeId = normalizeOrderPaymentMethod(method);
  return STORE_TO_ORDER_PAYMENT_METHOD[storeId] || storeId || method || '';
}

/** Whether the payment method requires digital transfer verification. */
export function isDigitalPaymentMethod(methodId) {
  const normalized = normalizeOrderPaymentMethod(methodId);
  return [
    PAYMENT_METHODS.BANK_PALESTINE,
    PAYMENT_METHODS.PALPAY,
    PAYMENT_METHODS.JAWWAL_PAY,
  ].includes(normalized);
}

/** Whether the payment method uses optional notes only (no transfer proof). */
export function isSimplePaymentMethod(methodId) {
  return [
    PAYMENT_METHODS.CASH_ON_DELIVERY,
    PAYMENT_METHODS.SELLER_AGREEMENT,
  ].includes(methodId);
}

/**
 * Extract seller payment details from store settings.
 */
export function getStorePaymentInfo(store, paymentMethodId) {
  const settingsKey = PAYMENT_SETTING_KEYS[paymentMethodId];
  if (!settingsKey) return null;

  const root = store?.paymentSettings || store?.payment || {};
  const info = root[settingsKey] || root[paymentMethodId] || {};

  if (
    paymentMethodId === PAYMENT_METHODS.CASH_ON_DELIVERY
    || paymentMethodId === PAYMENT_METHODS.SELLER_AGREEMENT
  ) {
    const on = info.enabled === true;
    return {
      qrCodeUrl: '',
      accountOwnerName: '',
      accountNumber: '',
      enabled: on,
      configured: on,
    };
  }

  const hasData = Boolean(
    info.qrCodeUrl || info.qrCode || info.qrImage || info.qr
    || info.accountOwnerName || info.ownerName || info.accountName
    || info.accountNumber || info.transferNumber || info.phoneNumber,
  );

  if (!hasData) {
    return {
      qrCodeUrl: '',
      accountOwnerName: '',
      accountNumber: '',
      enabled: false,
      configured: false,
    };
  }

  return {
    qrCodeUrl: info.qrCodeUrl || info.qrCode || info.qrImage || info.qr || '',
    accountOwnerName: info.accountOwnerName || info.ownerName || info.accountName || info.name || '',
    accountNumber: info.accountNumber || info.transferNumber || info.phoneNumber || info.number || '',
    accountType: info.accountType || 'merchant',
    enabled: info.enabled !== false,
    configured: true,
  };
}

/**
 * Enabled payment method ids for a store.
 * Prefers backend enabledPaymentMethods; falls back to paymentSettings.
 */
export function getStoreEnabledPaymentMethods(store) {
  if (!store) return [];

  if (Array.isArray(store.enabledPaymentMethods) && store.enabledPaymentMethods.length) {
    return store.enabledPaymentMethods.map((id) => normalizeOrderPaymentMethod(id) || id);
  }

  const settings = store.paymentSettings || {};
  const enabled = [];

  if (settings.cashOnDelivery?.enabled) enabled.push(PAYMENT_METHODS.CASH_ON_DELIVERY);
  if (settings.agreementWithStore?.enabled) enabled.push(PAYMENT_METHODS.SELLER_AGREEMENT);

  [PAYMENT_METHODS.BANK_PALESTINE, PAYMENT_METHODS.PALPAY, PAYMENT_METHODS.JAWWAL_PAY].forEach((methodId) => {
    const info = getStorePaymentInfo(store, methodId);
    if (info?.enabled && info?.configured) enabled.push(methodId);
  });

  return enabled;
}

/** Whether the store has the order's original payment method enabled and configured. */
export function isOrderPaymentMethodAvailable(store, orderPaymentMethod) {
  const methodId = normalizeOrderPaymentMethod(orderPaymentMethod);
  if (!methodId || !store) return false;

  const enabled = getStoreEnabledPaymentMethods(store);
  if (enabled.includes(methodId)) {
    const info = getStorePaymentInfo(store, methodId);
    return Boolean(info?.configured || info?.enabled);
  }

  const info = getStorePaymentInfo(store, methodId);
  return Boolean(info?.enabled && info?.configured);
}

/** Payment account details for the method used on an order. */
export function getOrderPaymentStoreInfo(store, orderPaymentMethod) {
  const methodId = normalizeOrderPaymentMethod(orderPaymentMethod);
  if (!methodId) return null;

  const info = getStorePaymentInfo(store, methodId);
  if (!info) return null;

  return {
    ...info,
    methodId,
    available: isOrderPaymentMethodAvailable(store, orderPaymentMethod),
  };
}

export function getPaymentMethodStoreNote(store, paymentMethodId) {
  const settingsKey = PAYMENT_SETTING_KEYS[paymentMethodId];
  if (!settingsKey || !store) return '';
  const settings = store.paymentSettings || {};
  return String(settings[settingsKey]?.note || '').trim();
}

export function validatePaymentDraft(draft) {
  const method = draft.paymentMethod;

  if (!method) {
    return {
      valid: false,
      message: 'يرجى اختيار طريقة الدفع',
    };
  }

  if (isSimplePaymentMethod(method)) {
    return { valid: true };
  }

  if (!isDigitalPaymentMethod(method)) {
    return { valid: true };
  }

  const hasReceipt = Boolean(draft.transferProofUrl);
  const hasManualDetails = Boolean(
    draft.transferSenderName?.trim()
    && draft.transferContactNumber?.trim(),
  );

  if (hasReceipt || hasManualDetails) {
    return { valid: true };
  }

  return {
    valid: false,
    message: 'يرجى رفع إيصال التحويل أو إدخال اسم المحول ورقم التواصل',
  };
}
