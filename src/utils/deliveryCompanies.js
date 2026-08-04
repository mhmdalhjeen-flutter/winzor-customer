/**
 * Delivery companies — fetched from API with local fallback for offline/dev.
 */
import api from '../api/axios';

/** Local fallback catalog when API is unavailable. */
export const DELIVERY_COMPANIES_FALLBACK = [
  {
    id: 'speedy-express',
    name: 'Speedy Express',
    nameAr: 'سبيدي إكسبرس',
    phone: '0599-111-222',
    logo: null,
    basePrice: 10,
    extraOrderPrice: 3,
    currency: 'ILS',
    servedRegionIds: [],
    servesAllRegions: true,
    enabledPaymentMethods: ['cash_on_delivery', 'bank_palestine', 'palpay'],
    paymentSettings: {
      cashOnDelivery: { enabled: true },
      bankPalestine: { enabled: true, qrCodeUrl: '', accountOwnerName: 'سبيدي إكسبرس', accountNumber: '1234567890' },
      palPay: { enabled: true, qrCodeUrl: '', accountOwnerName: 'Speedy PalPay', accountNumber: '0599111222' },
      jawwalPay: { enabled: false },
    },
  },
  {
    id: 'fast-delivery',
    name: 'Fast Delivery',
    nameAr: 'فاست دليفري',
    phone: '0598-333-444',
    logo: null,
    basePrice: 8,
    extraOrderPrice: 2.5,
    currency: 'ILS',
    servedRegionIds: [],
    servesAllRegions: false,
    enabledPaymentMethods: ['cash_on_delivery', 'palpay'],
    paymentSettings: {
      cashOnDelivery: { enabled: true },
      bankPalestine: { enabled: false },
      palPay: { enabled: true, qrCodeUrl: '', accountOwnerName: 'Fast PalPay', accountNumber: '0598333444' },
      jawwalPay: { enabled: false },
    },
  },
  {
    id: 'city-courier',
    name: 'City Courier',
    nameAr: 'سيتي كورير',
    phone: '0597-555-666',
    logo: null,
    basePrice: 12,
    extraOrderPrice: 4,
    currency: 'ILS',
    servedRegionIds: [],
    servesAllRegions: true,
    enabledPaymentMethods: ['cash_on_delivery', 'bank_palestine', 'jawwal_pay'],
    paymentSettings: {
      cashOnDelivery: { enabled: true },
      bankPalestine: { enabled: true, qrCodeUrl: '', accountOwnerName: 'City Courier', accountNumber: '9876543210' },
      palPay: { enabled: false },
      jawwalPay: { enabled: true, qrCodeUrl: '', accountOwnerName: 'City Jawwal', accountNumber: '0597555666' },
    },
  },
];

let cachedCompanies = null;
let cacheAt = 0;
const CACHE_MS = 60 * 1000;

export function getUserRegionId() {
  try {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const region = user?.preferences?.regionId;
    if (!region) return null;
    return String(region._id || region);
  } catch {
    return null;
  }
}

export function getDeliveryCompanyById(companyId, companies = null) {
  const list = companies || cachedCompanies || DELIVERY_COMPANIES_FALLBACK;
  return list.find((c) => c.id === companyId || c._id === companyId || c.slug === companyId) || null;
}

export function isBestCompanyForRegion(company, regionId) {
  if (!regionId) return false;
  if (company.servesAllRegions) return true;
  if (!company?.servedRegionIds?.length) return false;
  const normalized = String(regionId);
  return company.servedRegionIds.some((id) => String(id) === normalized);
}

export function calculateDeliveryCost(company, orderCount) {
  if (!company || orderCount <= 0) return 0;
  const extras = Math.max(0, orderCount - 1);
  return company.basePrice + extras * company.extraOrderPrice;
}

export function getDeliveryCompanies() {
  return cachedCompanies || DELIVERY_COMPANIES_FALLBACK;
}

export async function fetchDeliveryCompanies({ force = false } = {}) {
  const now = Date.now();
  if (!force && cachedCompanies && now - cacheAt < CACHE_MS) {
    return cachedCompanies;
  }

  try {
    const regionId = getUserRegionId();
    const params = regionId ? { regionId } : undefined;
    const { data } = await api.get('/delivery-companies', { params });
    const list = Array.isArray(data) ? data : [];
    if (list.length) {
      cachedCompanies = list;
      cacheAt = now;
      return list;
    }
  } catch {
    /* fallback below */
  }

  return cachedCompanies || DELIVERY_COMPANIES_FALLBACK;
}

export async function hydrateDeliveryCompanies() {
  return fetchDeliveryCompanies({ force: true });
}

/** @deprecated use fetchDeliveryCompanies */
export const DELIVERY_COMPANIES = DELIVERY_COMPANIES_FALLBACK;

export function normalizeDeliverySession(session) {
  if (!session) return null;

  const orders = session.orders?.length
    ? session.orders
    : (session.orderStoreIds || []).map((storeId) => ({
      orderId: null,
      storeId: String(storeId),
      storeName: '',
    }));

  const company = session.company || getDeliveryCompanyById(session.companyId);

  return {
    ...session,
    orders,
    company,
    phase: session.phase || 'collecting',
    submitted: Boolean(session.submitted),
  };
}
