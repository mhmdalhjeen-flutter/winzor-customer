import React from 'react';
import { Truck } from 'lucide-react';

export default function DeliveryCompanyLogo({ company, size = 'md', className = '' }) {
  const sizeClass = size === 'lg' ? 'dc-company-logo--lg' : 'dc-company-logo--md';

  if (company?.logo) {
    return (
      <img
        src={company.logo}
        alt=""
        className={`dc-company-logo ${sizeClass}${className ? ` ${className}` : ''}`}
      />
    );
  }

  return (
    <span className={`dc-company-logo dc-company-logo--fallback ${sizeClass}${className ? ` ${className}` : ''}`} aria-hidden>
      <Truck size={size === 'lg' ? 28 : 20} strokeWidth={2.2} />
    </span>
  );
}
