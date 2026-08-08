import React, { useEffect, useMemo, useState } from 'react';
import { Phone, Star, Check, Truck } from 'lucide-react';
import { formatPrice } from '../../utils/currency';
import {
  getDeliveryCompanies,
  fetchDeliveryCompanies,
  getUserRegionId,
  isBestCompanyForRegion,
} from '../../utils/deliveryCompanies';
import { getDefaultDeliveryCompanyId } from '../../utils/deliveryDefaultsStorage';

function CompanyLogo({ company }) {
  if (company.logo) {
    return <img src={company.logo} alt="" className="delivery-company-card__logo-img" />;
  }
  return (
    <span className="delivery-company-card__logo-fallback" aria-hidden>
      <Truck size={20} strokeWidth={2.2} />
    </span>
  );
}

export default function DeliveryCompanyPicker({ value, onSelect, companies: companiesProp }) {
  const [companies, setCompanies] = useState(companiesProp ?? getDeliveryCompanies());

  useEffect(() => {
    if (companiesProp) {
      setCompanies(companiesProp);
      return;
    }
    let mounted = true;
    fetchDeliveryCompanies().then((list) => {
      if (mounted) setCompanies(list);
    });
    return () => { mounted = false; };
  }, [companiesProp]);

  const defaultCompanyId = getDefaultDeliveryCompanyId();

  const list = useMemo(() => {
    const raw = Array.isArray(companies) ? [...companies] : [];
    if (!defaultCompanyId) return raw;
    raw.sort((a, b) => {
      if (String(a.id) === String(defaultCompanyId)) return -1;
      if (String(b.id) === String(defaultCompanyId)) return 1;
      return 0;
    });
    return raw;
  }, [companies, defaultCompanyId]);

  const userRegionId = getUserRegionId();
  const selectedValue = value || defaultCompanyId || '';

  return (
    <ul className="delivery-company-list" role="listbox" aria-label="شركات التوصيل">
      {list.map((company) => {
        const selected = String(selectedValue) === String(company.id);
        const isBest = isBestCompanyForRegion(company, userRegionId);
        const isDefault = String(defaultCompanyId) === String(company.id);
        const displayName = company.nameAr || company.name;

        return (
          <li key={company.id}>
            <button
              type="button"
              role="option"
              aria-selected={selected}
              className={[
                'delivery-company-card',
                selected && 'delivery-company-card--selected',
              ].filter(Boolean).join(' ')}
              onClick={() => onSelect(company)}
            >
              <div className="delivery-company-card__top">
                <span className="delivery-company-card__logo">
                  <CompanyLogo company={company} />
                </span>
                <div className="delivery-company-card__info">
                  <span className="delivery-company-card__name">{displayName}</span>
                  <span className="delivery-company-card__phone">
                    <Phone size={12} />
                    {company.phone}
                  </span>
                </div>
                {selected && (
                  <span className="delivery-company-card__check" aria-hidden>
                    <Check size={16} strokeWidth={3} />
                  </span>
                )}
              </div>

              {(isBest || isDefault) && (
                <span className="delivery-company-card__badge">
                  <Star size={12} fill="currentColor" />
                  {isDefault ? 'اختيارك السابق' : 'أفضل خيار لمنطقتك'}
                </span>
              )}

              <div className="delivery-company-card__pricing">
                <span>
                  <strong>{formatPrice(company.basePrice, company.currency)}</strong>
                  <small>سعر أساسي</small>
                </span>
                <span>
                  <strong>{formatPrice(company.extraOrderPrice, company.currency)}</strong>
                  <small>لكل طلب إضافي</small>
                </span>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
