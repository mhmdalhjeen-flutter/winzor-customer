/** Persisted default delivery address, phone & company (survives browser close). */

const ADDRESS_KEY = 'winzor_default_delivery_address';
const PHONE_KEY = 'winzor_default_delivery_phone';
const COMPANY_KEY = 'winzor_default_delivery_company';

function readString(key) {
  try {
    return String(localStorage.getItem(key) || '').trim();
  } catch {
    return '';
  }
}

function writeString(key, value) {
  try {
    const next = String(value || '').trim();
    if (!next) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, next);
    }
  } catch {
    /* storage unavailable */
  }
}

export function getDefaultDeliveryAddress() {
  return readString(ADDRESS_KEY);
}

export function setDefaultDeliveryAddress(address) {
  writeString(ADDRESS_KEY, address);
}

export function getDefaultDeliveryPhone() {
  return readString(PHONE_KEY);
}

export function setDefaultDeliveryPhone(phone) {
  writeString(PHONE_KEY, phone);
}

/** Remember a phone entered during checkout/payment for future delivery confirms. */
export function rememberDeliveryPhone(phone) {
  const next = String(phone || '').trim();
  if (next) setDefaultDeliveryPhone(next);
}

export function getDefaultDeliveryCompanyId() {
  return readString(COMPANY_KEY);
}

export function setDefaultDeliveryCompanyId(companyId) {
  writeString(COMPANY_KEY, companyId);
}

/** The first company the customer picks becomes the default for the next trip. */
export function rememberDefaultDeliveryCompanyId(companyId) {
  const next = String(companyId || '').trim();
  if (next) setDefaultDeliveryCompanyId(next);
}
