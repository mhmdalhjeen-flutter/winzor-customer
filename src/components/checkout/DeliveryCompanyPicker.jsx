import React, { useEffect, useMemo, useState } from 'react';
import { Phone, Star, Check, Truck } from 'lucide-react';
import { formatPrice } from '../../utils/currency';
import {
  getDeliveryCompanies,
  fetchDeliveryCompanies,
  getUserRegionId,
  isBestCompanyForRegion,
} from '../../utils/deliveryCompanies';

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

  const list = useMemo(
    () => (Array.isArray(companies) ? companies : []),
    [companies],
  );

  const userRegionId = getUserRegionId();

  return (
    <ul className="delivery-company-list" role="listbox" aria-label="شركات التوصيل">
      {list.map((company) => {
        const selected = value === company.id;
        const isBest = isBestCompanyForRegion(company, userRegionId);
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

              {isBest && (
                <span className="delivery-company-card__badge">
                  <Star size={12} fill="currentColor" />
                  أفضل خيار لمنطقتك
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
