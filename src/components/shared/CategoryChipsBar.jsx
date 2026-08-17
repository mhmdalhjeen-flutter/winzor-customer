import React, { useEffect, useRef } from 'react';
import { resolveCategoryTypeIcon } from '../../utils/categoryTypeIcons';

function CategoryChipIcon({ category, isAll, className }) {
  const resolved = resolveCategoryTypeIcon(category, { isAll });
  if (resolved.type === 'emoji') {
    return (
      <span className={className} aria-hidden="true">
        {resolved.value}
      </span>
    );
  }
  const Icon = resolved.Icon;
  return <Icon size={13} strokeWidth={2.25} className={className} aria-hidden="true" />;
}

/**
 * Horizontally scrollable category chips — الكل first, then root categories.
 * When `sticky` is set, an outer wrapper sticks below the app header while
 * the inner scroller keeps overflow-x (avoids sticky being broken by overflow).
 *
 * @param {'default'|'caramel'|'teal'} [variant='default'] — homepage palette (teal on Home)
 * @param {boolean} [showIcons=false] — icon beside each type name
 */
export default function CategoryChipsBar({
  categories = [],
  selectedId = '',
  onSelect,
  loading = false,
  ariaLabel = 'تصنيفات',
  sticky = false,
  variant = 'default',
  showIcons = false,
}) {
  const scrollerRef = useRef(null);
  const selectedRef = useRef(null);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const chip = selectedRef.current;
    if (!scroller || !chip) return;

    // Prefer in-scroller horizontal centering — avoids page jump while sticky.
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

  const chips = loading && !categories.length
    ? null
    : [
      { id: '', name: 'الكل', category: null, isAll: true },
      ...categories.map((c) => ({ id: String(c._id), name: c.name, category: c, isAll: false })),
    ];

  const variantClass = {
    caramel: 'category-chips--caramel',
    teal: 'category-chips--teal',
  }[variant] || '';

  const stickyVariantClass = {
    caramel: 'category-chips-sticky--caramel',
    teal: 'category-chips-sticky--teal',
  }[variant] || '';

  const scrollerClass = [
    'category-chips',
    variantClass,
  ].filter(Boolean).join(' ');

  const stickyClass = [
    'category-chips-sticky',
    stickyVariantClass,
  ].filter(Boolean).join(' ');

  const scroller = (
    <div
      ref={scrollerRef}
      className={scrollerClass}
      role={chips ? 'tablist' : undefined}
      aria-label={chips ? ariaLabel : undefined}
      aria-hidden={chips ? undefined : true}
      dir="rtl"
      data-onboarding="filters"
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
              className={`category-chips__chip ${selected ? 'is-selected' : ''}`}
              onClick={() => onSelect?.(chip.id)}
            >
              {showIcons ? (
                <span className="category-chips__chip-inner">
                  <CategoryChipIcon
                    category={chip.category}
                    isAll={chip.isAll}
                    className="category-chips__chip-icon"
                  />
                  <span className="category-chips__chip-label">{chip.name}</span>
                </span>
              ) : (
                chip.name
              )}
            </button>
          );
        })
        : Array.from({ length: 5 }).map((_, i) => (
          <span key={i} className="category-chips__skeleton" />
        ))}
    </div>
  );

  if (!sticky) return scroller;

  return (
    <div className={stickyClass}>
      {scroller}
    </div>
  );
}
