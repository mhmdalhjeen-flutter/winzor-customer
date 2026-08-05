/** Persisted default delivery address & phone (survives browser close). */

const ADDRESS_KEY = 'winzor_default_delivery_address';
const PHONE_KEY = 'winzor_default_delivery_phone';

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
