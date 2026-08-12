import React, { useEffect, useMemo, useState } from 'react';
import { Phone, Star, Check, Truck, ChevronDown, MapPin } from 'lucide-react';
import { formatPrice } from '../../utils/currency';
import {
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

function DeliveryRegionsPanel({ company, userRegionId, expanded, onToggle }) {
  const regionNames = company.servedRegionNames?.length
    ? company.servedRegionNames
    : (company.servedRegionIds || []);

  const coversUser = isBestCompanyForRegion(company, userRegionId);

  return (
    <div className="delivery-company-card__regions">
      <button
        type="button"
        className={`delivery-company-card__regions-toggle${expanded ? ' is-open' : ''}`}
        onClick={(event) => {
          event.stopPropagation();
          onToggle();
        }}
        aria-expanded={expanded}
      >
        <span>مناطق التوصيل</span>
        <ChevronDown size={14} strokeWidth={2.4} aria-hidden />
      </button>

      {expanded && (
        company.servesAllRegions ? (
          <p className="delivery-company-card__regions-all">تغطي جميع المناطق</p>
        ) : regionNames.length ? (
          <ul className="delivery-company-card__regions-list">
            {regionNames.map((name) => (
              <li key={String(name)}>{name}</li>
            ))}
          </ul>
        ) : (
          <p className="delivery-company-card__regions-all">لم تُحدَّد مناطق بعد</p>
        )
      )}

      {userRegionId && (
        <p className={`delivery-company-card__regions-match${coversUser ? '' : ' is-out'}`}>
          <MapPin size={11} strokeWidth={2.2} aria-hidden />
          {coversUser ? 'منطقتك ضمن التغطية' : 'قد لا تغطي منطقتك'}
        </p>
      )}
    </div>
  );
}

export default function DeliveryCompanyPicker({ value, onSelect, companies: companiesProp }) {
  const [companies, setCompanies] = useState(companiesProp ?? []);
  const [loading, setLoading] = useState(!companiesProp);
  const [expandedRegions, setExpandedRegions] = useState({});

  useEffect(() => {
    if (companiesProp) {
      setCompanies(companiesProp);
      setLoading(false);
      return;
    }
    let mounted = true;
    setLoading(true);
    fetchDeliveryCompanies({ force: true })
      .then((list) => {
        if (mounted) setCompanies(Array.isArray(list) ? list : []);
      })
      .finally(() => {
        if (mounted) setLoading(false);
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

  const toggleRegions = (companyId) => {
    setExpandedRegions((prev) => ({
      ...prev,
      [companyId]: !prev[companyId],
    }));
  };

  return (
    <ul className="delivery-company-list" role="listbox" aria-label="شركات التوصيل">
      {loading && (
        <li className="delivery-company-list__state">جاري تحميل شركات التوصيل...</li>
      )}
      {!loading && list.length === 0 && (
        <li className="delivery-company-list__state delivery-company-list__state--empty">
          لا توجد شركات توصيل متاحة حالياً. حاول لاحقاً أو تواصل مع الدعم.
        </li>
      )}
      {!loading && list.map((company) => {
        const selected = String(selectedValue) === String(company.id);
        const isBest = isBestCompanyForRegion(company, userRegionId);
        const isDefault = String(defaultCompanyId) === String(company.id);
        const displayName = company.nameAr || company.name;
        const companyKey = String(company.id || company._id);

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

              <DeliveryRegionsPanel
                company={company}
                userRegionId={userRegionId}
                expanded={Boolean(expandedRegions[companyKey])}
                onToggle={() => toggleRegions(companyKey)}
              />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
