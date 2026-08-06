import React, { useEffect, useRef } from 'react';

/**
 * Horizontally scrollable category chips — الكل first, then root categories.
 */
export default function CategoryChipsBar({
  categories = [],
  selectedId = '',
  onSelect,
  loading = false,
  ariaLabel = 'تصنيفات',
  sticky = false,
}) {
  const scrollerRef = useRef(null);
  const selectedRef = useRef(null);

  useEffect(() => {
    const chip = selectedRef.current;
    if (!chip) return;
    chip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [selectedId]);

  if (loading && !categories.length) {
    return (
      <div className={`category-chips ${sticky ? 'category-chips--sticky' : ''}`} aria-hidden>
        {Array.from({ length: 5 }).map((_, i) => (
          <span key={i} className="category-chips__skeleton" />
        ))}
      </div>
    );
  }

  const chips = [
    { id: '', name: 'الكل' },
    ...categories.map((c) => ({ id: String(c._id), name: c.name })),
  ];

  return (
    <div
      ref={scrollerRef}
      className={`category-chips ${sticky ? 'category-chips--sticky' : ''}`}
      role="tablist"
      aria-label={ariaLabel}
      dir="rtl"
      data-onboarding="filters"
    >
      {chips.map((chip) => {
        const selected = String(selectedId || '') === String(chip.id || '');
        return (
          <button
            key={chip.id || 'all'}
            type="button"
            role="tab"
            aria-selected={selected}
            ref={selected ? selectedRef : undefined}
            className={`category-chips__chip ${selected ? 'is-selected' : ''}`}
            onClick={() => onSelect?.(chip.id)}
          >
            {chip.name}
          </button>
        );
      })}
    </div>
  );
}
