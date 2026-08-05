import React from 'react';

const BADGE_TONES = {
  category: 'bg-violet-50 text-violet-800 border-violet-200/80',
  region: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
};

/**
 * Segmented offers mode control:
 * - كل العروض | العروض القريبة  (default / all mode)
 * - كل العروض | تغيير المنطقة   (nearby mode with saved region)
 */
export default function OffersModeHeader({
  mode = 'all',
  hasNearbyRegion = false,
  nearbyLabels = [],
  categoryBadges = [],
  onSelectAll,
  onSelectNearby,
  onChangeRegion,
  onClearCategories,
}) {
  const nearbyLabel = mode === 'nearby' && hasNearbyRegion ? 'تغيير المنطقة' : 'العروض القريبة';

  const handleNearbyClick = () => {
    if (mode === 'nearby' && hasNearbyRegion) {
      onChangeRegion?.();
      return;
    }
    onSelectNearby?.();
  };

  return (
    <div className="space-y-2.5" dir="rtl">
      <div
        className="offers-mode-seg"
        role="tablist"
        aria-label="عرض العروض"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'all'}
          onClick={onSelectAll}
          className={`offers-mode-seg__btn ${mode === 'all' ? 'is-active' : ''}`}
        >
          كل العروض
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'nearby'}
          onClick={handleNearbyClick}
          className={`offers-mode-seg__btn ${mode === 'nearby' ? 'is-active' : ''}`}
        >
          {nearbyLabel}
        </button>
      </div>

      {mode === 'nearby' && nearbyLabels.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-0.5">
          <span className="text-[10px] font-black text-gray-400">العروض في:</span>
          {nearbyLabels.map((label, idx) => (
            <React.Fragment key={`${label}-${idx}`}>
              {idx > 0 && (
                <span className="text-gray-300 font-black text-xs select-none" aria-hidden>—</span>
              )}
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-black border ${BADGE_TONES.region}`}>
                {label}
              </span>
            </React.Fragment>
          ))}
        </div>
      )}

      {categoryBadges.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-[10px] font-black text-gray-400">التصنيف:</span>
            {categoryBadges.map((badge, idx) => (
              <React.Fragment key={badge.key}>
                {idx > 0 && (
                  <span className="text-gray-300 font-black text-xs select-none" aria-hidden>—</span>
                )}
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-black border ${BADGE_TONES.category}`}>
                  {badge.label}
                </span>
              </React.Fragment>
            ))}
          </div>
          {onClearCategories && (
            <button
              type="button"
              onClick={onClearCategories}
              className="shrink-0 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-black text-violet-700 bg-violet-50 border border-violet-200/80 active:scale-[0.98] transition-transform"
            >
              إلغاء الفلترة
            </button>
          )}
        </div>
      )}
    </div>
  );
}
