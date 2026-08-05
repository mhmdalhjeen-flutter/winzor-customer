import React from 'react';

/**
 * Lightweight region context title shown only in nearby mode.
 * Example: 📍 العروض في "غزة"
 */
export default function NearbyRegionTitle({
  visible = false,
  entityLabel = 'العروض',
  regionName = '',
}) {
  if (!visible || !regionName) return null;

  return (
    <p className="nearby-region-title" dir="rtl">
      <span className="nearby-region-title__pin" aria-hidden>📍</span>
      <span>
        {entityLabel} في &ldquo;{regionName}&rdquo;
      </span>
    </p>
  );
}
