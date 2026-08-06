import React, { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';

/**
 * Collapsed search icon that expands into an input with smooth animation.
 * Shows an active-search banner when a query is present.
 */
export default function ExpandableSearchField({
  value = '',
  onChange,
  onClear,
  placeholder = 'ابحث...',
  ariaLabel = 'بحث',
  resultsLabel = 'نتائج البحث',
  layout = 'default',
}) {
  const [expanded, setExpanded] = useState(false);
  const inputRef = useRef(null);
  const trimmed = value.trim();
  const hasQuery = trimmed.length > 0;

  useEffect(() => {
    if (expanded) {
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
    return undefined;
  }, [expanded]);

  useEffect(() => {
    if (hasQuery && !expanded) setExpanded(true);
  }, [hasQuery, expanded]);

  const handleClear = () => {
    onClear?.();
    onChange?.('');
    setExpanded(false);
  };

  const handleCollapse = () => {
    if (hasQuery) {
      handleClear();
      return;
    }
    setExpanded(false);
  };

  const isInline = layout === 'inline';

  return (
    <div className={`expandable-search ${isInline ? 'expandable-search--inline' : ''}`} dir="rtl">
      {!isInline && (
        <div className={`expandable-search__row ${expanded || hasQuery ? 'is-expanded' : ''}`}>
          {!expanded && !hasQuery ? (
            <button
              type="button"
              className="expandable-search__toggle"
              onClick={() => setExpanded(true)}
              aria-label={ariaLabel}
            >
              <Search size={17} strokeWidth={2.25} />
            </button>
          ) : (
            <div className="expandable-search__field">
              <Search
                size={16}
                className="expandable-search__field-icon"
                aria-hidden
              />
              <input
                ref={inputRef}
                type="search"
                value={value}
                onChange={(e) => onChange?.(e.target.value)}
                placeholder={placeholder}
                className="expandable-search__input"
                aria-label={ariaLabel}
              />
              <button
                type="button"
                className="expandable-search__close"
                onClick={handleCollapse}
                aria-label="إغلاق البحث"
              >
                <X size={15} strokeWidth={2.5} />
              </button>
            </div>
          )}
        </div>
      )}

      {isInline && (
        <>
          <div className="expandable-search__inline-toggle-wrap">
            {!expanded && !hasQuery ? (
              <button
                type="button"
                className="expandable-search__toggle expandable-search__toggle--inline"
                onClick={() => setExpanded(true)}
                aria-label={ariaLabel}
              >
                <Search size={17} strokeWidth={2.25} />
              </button>
            ) : (
              <button
                type="button"
                className="expandable-search__toggle expandable-search__toggle--inline is-active"
                onClick={() => setExpanded(true)}
                aria-label={ariaLabel}
              >
                <Search size={17} strokeWidth={2.25} />
              </button>
            )}
          </div>
          {(expanded || hasQuery) && (
            <div className="expandable-search__inline-panel">
              <div className="expandable-search__field">
                <Search
                  size={16}
                  className="expandable-search__field-icon"
                  aria-hidden
                />
                <input
                  ref={inputRef}
                  type="search"
                  value={value}
                  onChange={(e) => onChange?.(e.target.value)}
                  placeholder={placeholder}
                  className="expandable-search__input"
                  aria-label={ariaLabel}
                />
                <button
                  type="button"
                  className="expandable-search__close"
                  onClick={handleCollapse}
                  aria-label="إغلاق البحث"
                >
                  <X size={15} strokeWidth={2.5} />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {hasQuery && (
        <div className="search-results-banner" role="status" aria-live="polite">
          <span className="search-results-banner__text">
            {resultsLabel}: &ldquo;{trimmed}&rdquo;
          </span>
          <button
            type="button"
            className="search-results-banner__clear"
            onClick={handleClear}
          >
            مسح
          </button>
        </div>
      )}
    </div>
  );
}
