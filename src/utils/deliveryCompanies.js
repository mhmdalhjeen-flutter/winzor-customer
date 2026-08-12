/**
 * Delivery companies — fetched from API only (no demo catalog in production).
 */
import api from '../api/axios';
import {
  getDefaultDeliveryCompanyId,
  setDefaultDeliveryCompanyId,
} from './deliveryDefaultsStorage';
import { clearDeliverySession, loadDeliverySession } from './deliverySessionStorage';

/** Legacy demo slugs — must never appear in production UI */
export const DEMO_DELIVERY_COMPANY_IDS = new Set([
  'speedy-express',
  'fast-delivery',
  'city-courier',
]);

export function isDemoDeliveryCompanyId(id) {
  if (id == null || id === '') return false;
  return DEMO_DELIVERY_COMPANY_IDS.has(String(id));
}

function companyKey(company) {
  if (!company) return '';
  return String(company.id || company._id || company.slug || '');
}

export function purgeDemoDeliveryPersistence(validCompanies = []) {
  const validIds = new Set(
    (validCompanies || []).flatMap((c) => [c.id, c._id, c.slug].filter(Boolean).map(String))
  );

  const defaultId = getDefaultDeliveryCompanyId();
  if (defaultId) {
    const isDemo = isDemoDeliveryCompanyId(defaultId);
    const isStale = validIds.size > 0 && !validIds.has(String(defaultId));
    if (isDemo || isStale) setDefaultDeliveryCompanyId('');
  }

  const session = loadDeliverySession();
  if (!session) return;

  const sessionCompanyId = String(session.companyId || companyKey(session.company) || '');
  if (!sessionCompanyId) return;

  if (
    isDemoDeliveryCompanyId(sessionCompanyId)
    || (validIds.size > 0 && !validIds.has(sessionCompanyId))
  ) {
    clearDeliverySession();
  }
}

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
  if (!companyId || isDemoDeliveryCompanyId(companyId)) return null;
  const list = companies ?? cachedCompanies ?? [];
  return list.find(
    (c) => String(c.id) === String(companyId)
      || String(c._id) === String(companyId)
      || String(c.slug) === String(companyId)
  ) || null;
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

/** Returns cached API list only — never injects demo companies */
export function getDeliveryCompanies() {
  return cachedCompanies ?? [];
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
    cachedCompanies = list;
    cacheAt = now;
    purgeDemoDeliveryPersistence(list);
    return list;
  } catch {
    purgeDemoDeliveryPersistence(cachedCompanies ?? []);
    return cachedCompanies ?? [];
  }
}

export async function hydrateDeliveryCompanies() {
  return fetchDeliveryCompanies({ force: true });
}

/** @deprecated use fetchDeliveryCompanies — kept empty for legacy imports */
export const DELIVERY_COMPANIES = [];

export function normalizeDeliverySession(session) {
  if (!session) return null;

  if (session.companyId && isDemoDeliveryCompanyId(session.companyId)) {
    clearDeliverySession();
    return null;
  }

  const orders = session.orders?.length
    ? session.orders
    : (session.orderStoreIds || []).map((storeId) => ({
      orderId: null,
      storeId: String(storeId),
      storeName: '',
    }));

  let company = session.company;
  if (company && isDemoDeliveryCompanyId(companyKey(company))) {
    clearDeliverySession();
    return null;
  }

  if (!company && session.companyId) {
    company = getDeliveryCompanyById(session.companyId);
    if (!company) {
      clearDeliverySession();
      return null;
    }
  }

  return {
    ...session,
    orders,
    company,
    phase: session.phase || 'collecting',
    submitted: Boolean(session.submitted),
  };
}
