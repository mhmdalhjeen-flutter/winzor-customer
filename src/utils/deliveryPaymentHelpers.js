/**
 * Delivery fee breakdown and company payment helpers.
 */

import { PAYMENT_METHODS } from './checkoutConstants';

const PAYMENT_SETTING_KEYS = {
  [PAYMENT_METHODS.CASH_ON_DELIVERY]: 'cashOnDelivery',
  [PAYMENT_METHODS.SELLER_AGREEMENT]: 'agreementWithStore',
  [PAYMENT_METHODS.BANK_PALESTINE]: 'bankPalestine',
  [PAYMENT_METHODS.PALPAY]: 'palPay',
  [PAYMENT_METHODS.JAWWAL_PAY]: 'jawwalPay',
};

const ORDER_LABELS = ['الطلب الأول', 'الطلب الثاني', 'الطلب الثالث', 'الطلب الرابع', 'الطلب الخامس'];

export function getOrderLabel(index) {
  return ORDER_LABELS[index] || `الطلب ${index + 1}`;
}

export function buildDeliveryFeeBreakdown(company, orderCount) {
  if (!company || orderCount <= 0) {
    return { lines: [], total: 0, currency: company?.currency || 'ILS' };
  }

  const lines = [];
  for (let i = 0; i < orderCount; i += 1) {
    const isFirst = i === 0;
    lines.push({
      index: i + 1,
      label: getOrderLabel(i),
      amount: isFirst ? company.basePrice : company.extraOrderPrice,
      isExtra: !isFirst,
    });
  }

  const extras = Math.max(0, orderCount - 1);
  const total = company.basePrice + extras * company.extraOrderPrice;

  return {
    lines,
    total,
    currency: company.currency || 'ILS',
  };
}

export function getCompanyEnabledPaymentMethods(company) {
  const settings = company?.paymentSettings || {};
  const methods = company?.enabledPaymentMethods;

  if (Array.isArray(methods) && methods.length) {
    return methods.filter((methodId) => {
      const key = PAYMENT_SETTING_KEYS[methodId];
      if (!key) return false;
      const entry = settings[key];
      if (
        methodId === PAYMENT_METHODS.CASH_ON_DELIVERY
        || methodId === PAYMENT_METHODS.SELLER_AGREEMENT
      ) {
        return Boolean(entry?.enabled);
      }
      return Boolean(entry?.enabled) && Boolean(
        entry?.qrCodeUrl || entry?.accountOwnerName || entry?.accountNumber,
      );
    });
  }

  return Object.entries(PAYMENT_SETTING_KEYS)
    .filter(([methodId, key]) => {
      const entry = settings[key];
      if (!entry?.enabled) return false;
      if (
        methodId === PAYMENT_METHODS.CASH_ON_DELIVERY
        || methodId === PAYMENT_METHODS.SELLER_AGREEMENT
      ) {
        return true;
      }
      return Boolean(entry.qrCodeUrl || entry.accountOwnerName || entry.accountNumber);
    })
    .map(([methodId]) => methodId);
}

export function getDeliveryCompanyPaymentInfo(company, paymentMethodId) {
  const settingsKey = PAYMENT_SETTING_KEYS[paymentMethodId];
  if (!settingsKey || !company) return null;

  const root = company.paymentSettings || {};
  const info = root[settingsKey] || {};

  if (paymentMethodId === PAYMENT_METHODS.CASH_ON_DELIVERY
    || paymentMethodId === PAYMENT_METHODS.SELLER_AGREEMENT) {
    return {
      enabled: Boolean(info.enabled),
      configured: Boolean(info.enabled),
      qrCodeUrl: '',
      accountOwnerName: '',
      accountNumber: '',
    };
  }

  const hasData = Boolean(
    info.qrCodeUrl || info.accountOwnerName || info.accountNumber,
  );

  return {
    qrCodeUrl: info.qrCodeUrl || '',
    accountOwnerName: info.accountOwnerName || '',
    accountNumber: info.accountNumber || '',
    enabled: info.enabled !== false,
    configured: hasData,
  };
}

export function isDeliveryDigitalPayment(methodId) {
  return [
    PAYMENT_METHODS.BANK_PALESTINE,
    PAYMENT_METHODS.PALPAY,
    PAYMENT_METHODS.JAWWAL_PAY,
  ].includes(methodId);
}

export function isDeliveryCashPayment(methodId) {
  return methodId === PAYMENT_METHODS.CASH_ON_DELIVERY;
}

export function createDefaultDeliveryPaymentDraft() {
  return {
    paymentMethod: null,
    paymentNotes: '',
    transferProofUrl: '',
    transferProofPreview: '',
    transferSenderName: '',
    transferContactNumber: '',
    transferReferenceNumber: '',
    transferNote: '',
  };
}

export function validateDeliveryPaymentDraft(draft, company) {
  if (!draft?.paymentMethod) {
    return { valid: false, message: 'يرجى اختيار طريقة الدفع' };
  }

  const enabled = getCompanyEnabledPaymentMethods(company);
  if (!enabled.includes(draft.paymentMethod)) {
    return { valid: false, message: 'طريقة الدفع المختارة غير متاحة لشركة التوصيل' };
  }

  if (isDeliveryCashPayment(draft.paymentMethod)) {
    return { valid: true };
  }

  if (!isDeliveryDigitalPayment(draft.paymentMethod)) {
    return { valid: true };
  }

  const hasReceipt = Boolean(draft.transferProofUrl);
  const hasManualDetails = Boolean(
    draft.transferSenderName?.trim() && draft.transferContactNumber?.trim(),
  );

  if (hasReceipt || hasManualDetails) {
    return { valid: true };
  }

  return {
    valid: false,
    message: 'يرجى رفع إيصال التحويل أو إدخال اسم المحول ورقم التواصل',
  };
}

export async function submitDeliveryPayment(session, paymentDraft, { api, feeTotal } = {}) {
  const payload = {
    sessionId: session.sessionId,
    companyId: session.companyId,
    orderIds: (session.orders || []).map((o) => o.orderId),
    deliveryFee: feeTotal ?? session.feeBreakdown?.total ?? 0,
    deliveryAddress: session.deliveryAddress || '',
    contactNumber: session.deliveryPhone || paymentDraft.transferContactNumber || '',
    paymentMethod: paymentDraft.paymentMethod,
    paymentNotes: paymentDraft.paymentNotes || '',
    paymentProof: paymentDraft.transferProofUrl || '',
    transferInformation: {
      senderName: paymentDraft.transferSenderName || '',
      contactNumber: paymentDraft.transferContactNumber || session.deliveryPhone || '',
      referenceNumber: paymentDraft.transferReferenceNumber || '',
      note: paymentDraft.transferNote || '',
    },
  };

  if (!api) {
    throw new Error('تعذّر الاتصال بالخادم');
  }

  const { data } = await api.post('/delivery/trips', payload);
  return { success: true, trip: data.trip, payload };
}
