import React, { useEffect, useRef } from 'react';
import {
  getStoreCategoryImage,
  pickAllCategoriesImage,
  STORE_CATEGORY_FALLBACK_IMAGE,
} from '../../utils/storeCategoryImages';

/**
 * Store page category bar — thumbnail above category name.
 * Uses precomputed representative images from catalog products/offers.
 */
export default function StoreCategoryChipsBar({
  categories = [],
  selectedId = '',
  onSelect,
  categoryImageMap,
  catalogSections = [],
  store = null,
  loading = false,
  ariaLabel = 'تصنيفات المتجر',
}) {
  const scrollerRef = useRef(null);
  const selectedRef = useRef(null);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const chip = selectedRef.current;
    if (!scroller || !chip) return;

    try {
      const scrollerRect = scroller.getBoundingClientRect();
      const chipRect = chip.getBoundingClientRect();
      const delta = (chipRect.left + chipRect.right) / 2
        - (scrollerRect.left + scrollerRect.right) / 2;
      scroller.scrollBy({ left: delta, behavior: 'smooth' });
    } catch {
      chip.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }, [selectedId]);

  const allImage = pickAllCategoriesImage(catalogSections, store);

  const chips = loading && !categories.length
    ? null
    : [
      { id: '', name: 'الكل', image: allImage },
      ...categories.map((c) => ({
        id: String(c._id),
        name: c.name,
        image: getStoreCategoryImage(c._id, categoryImageMap, STORE_CATEGORY_FALLBACK_IMAGE),
      })),
    ];

  return (
    <div className="store-category-chips-sticky">
      <div
        ref={scrollerRef}
        className="store-category-chips"
        role={chips ? 'tablist' : undefined}
        aria-label={chips ? ariaLabel : undefined}
        aria-hidden={chips ? undefined : true}
        dir="rtl"
      >
        {chips
          ? chips.map((chip) => {
            const selected = String(selectedId || '') === String(chip.id || '');
            return (
              <button
                key={chip.id || 'all'}
                type="button"
                role="tab"
                aria-selected={selected}
                ref={selected ? selectedRef : undefined}
                className={`store-category-chip${selected ? ' is-active' : ''}`}
                onClick={() => onSelect?.(chip.id)}
              >
                <span className="store-category-chip__media">
                  <img
                    src={chip.image || STORE_CATEGORY_FALLBACK_IMAGE}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                </span>
                <span className="store-category-chip__label">{chip.name}</span>
              </button>
            );
          })
          : Array.from({ length: 5 }).map((_, i) => (
            <span key={i} className="store-category-chip store-category-chip--skeleton" aria-hidden>
              <span className="store-category-chip__media" />
              <span className="store-category-chip__label" />
            </span>
          ))}
      </div>
    </div>
  );
}
