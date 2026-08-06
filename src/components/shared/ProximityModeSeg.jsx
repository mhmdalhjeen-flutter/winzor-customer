import React from 'react';

/**
 * Compact proximity mode segmented control.
 * When nearby is active and a region exists, the second button becomes "تعديل المنطقة".
 */
export default function ProximityModeSeg({
  mode = 'all',
  hasRegion = false,
  allLabel = 'الكل',
  nearbyLabel = 'القريبة',
  editLabel = 'تعديل المنطقة',
  ariaLabel = 'وضع العرض',
  onSelectAll,
  onSelectNearby,
  onEditRegion,
}) {
  const secondLabel = mode === 'nearby' && hasRegion ? editLabel : nearbyLabel;

  const handleSecondClick = () => {
    if (mode === 'nearby' && hasRegion) {
      onEditRegion?.();
      return;
    }
    onSelectNearby?.();
  };

  return (
    <div
      className="proximity-mode-seg"
      data-mode={mode}
      role="tablist"
      aria-label={ariaLabel}
      dir="rtl"
    >
      <span className="proximity-mode-seg__indicator" aria-hidden />
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'all'}
        onClick={onSelectAll}
        className={`proximity-mode-seg__btn ${mode === 'all' ? 'is-active' : ''}`}
      >
        {allLabel}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'nearby'}
        onClick={handleSecondClick}
        className={`proximity-mode-seg__btn ${mode === 'nearby' ? 'is-active' : ''}`}
      >
        {secondLabel}
      </button>
    </div>
  );
}
