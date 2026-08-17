import React, { useEffect, useRef, useState } from 'react';
import { resolveCategoryTypeIcon, FALLBACK_CATEGORY_ICON } from '../../utils/categoryTypeIcons';
import { resolveImageUrl } from '../../utils/mediaUrl';

function TypeChipMedia({ category, isAll }) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [category?._id, category?.icon, isAll]);

  const resolved = imageFailed && category
    ? resolveCategoryTypeIcon({ ...category, icon: '' }, { isAll })
    : resolveCategoryTypeIcon(category, { isAll });

  if (resolved.type === 'image' && !imageFailed) {
    return (
      <img
        src={resolveImageUrl(resolved.value, { width: 96 })}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setImageFailed(true)}
      />
    );
  }

  if (resolved.type === 'emoji') {
    return (
      <span className="browse-type-chip__emoji" aria-hidden="true">
        {resolved.value}
      </span>
    );
  }

  const Icon = resolved.Icon || FALLBACK_CATEGORY_ICON;
  return <Icon size={22} strokeWidth={2} className="browse-type-chip__lucide" aria-hidden="true" />;
}

/**
 * Store-type category bar — icon above label (same layout as product category thumbnails).
 * Uses each store type's own icon from category data (emoji, image URL, or name-based fallback).
 */
export default function StoreTypeChipsBar({
  categories = [],
  selectedId = '',
  onSelect,
  loading = false,
  ariaLabel = 'تصنيفات المتاجر',
  sticky = true,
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

  const chips = loading && !categories.length
    ? null
    : [
      { id: '', name: 'الكل', category: null, isAll: true },
      ...categories.map((c) => ({
        id: String(c._id),
        name: c.name,
        category: c,
        isAll: false,
      })),
    ];

  const scroller = (
    <div
      ref={scrollerRef}
      className="browse-type-chips"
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
              className={`browse-type-chip${selected ? ' is-active' : ''}`}
              onClick={() => onSelect?.(chip.id)}
            >
              <span className="browse-type-chip__media">
                <TypeChipMedia category={chip.category} isAll={chip.isAll} />
              </span>
              <span className="browse-type-chip__label">{chip.name}</span>
            </button>
          );
        })
        : Array.from({ length: 5 }).map((_, i) => (
          <span key={i} className="browse-type-chip browse-type-chip--skeleton" aria-hidden>
            <span className="browse-type-chip__media" />
            <span className="browse-type-chip__label" />
          </span>
        ))}
    </div>
  );

  if (!sticky) return scroller;

  return (
    <div className="browse-type-chips-sticky">
      {scroller}
    </div>
  );
}
