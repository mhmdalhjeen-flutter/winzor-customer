import { useCallback, useEffect, useRef, useState } from 'react';
import { buildCategoryMaps } from '../utils/categoryDisplay';

function findRootCategoryId(categoryId, categories) {
  if (!categoryId || !categories?.length) return '';
  const { byId } = buildCategoryMaps(categories);
  let node = byId.get(String(categoryId));
  if (!node) return String(categoryId);

  while (node) {
    const parentId = node.parent || node.parentId;
    if (!parentId) return String(node._id);
    node = byId.get(String(parentId));
  }
  return String(categoryId);
}

function reelRootCategoryId(reel, categories) {
  const id = reel?.categoryId || reel?.parentCategoryId;
  return findRootCategoryId(id, categories);
}

export function useCategoryScrollSync({ categories = [], enabled = true }) {
  const sectionsRef = useRef(new Map());
  const programmaticRef = useRef(false);
  const programmaticTimerRef = useRef(null);
  const [activeCategoryId, setActiveCategoryId] = useState('');

  const registerSection = useCallback((reel, element) => {
    if (!reel) return;
    const key = String(reel.categoryId || reel.categoryName || '');
    if (!key) return;

    if (!element) {
      sectionsRef.current.delete(key);
      return;
    }

    sectionsRef.current.set(key, {
      element,
      reel,
      rootCategoryId: reelRootCategoryId(reel, categories),
    });
  }, [categories]);

  const scrollToCategory = useCallback((categoryId) => {
    const normalized = String(categoryId || '');
    setActiveCategoryId(normalized);

    programmaticRef.current = true;
    if (programmaticTimerRef.current) {
      window.clearTimeout(programmaticTimerRef.current);
    }

    if (!normalized) {
      const offersEl = document.getElementById('home-offers');
      offersEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      programmaticTimerRef.current = window.setTimeout(() => {
        programmaticRef.current = false;
      }, 700);
      return;
    }

    const match = [...sectionsRef.current.values()].find(
      (section) => section.rootCategoryId === normalized,
    );

    if (match?.element) {
      match.element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    programmaticTimerRef.current = window.setTimeout(() => {
      programmaticRef.current = false;
    }, 700);
  }, []);

  useEffect(() => {
    if (!enabled || !categories.length) return undefined;

    const readOffset = () => {
      const stickyEl = document.querySelector('.category-chips-sticky');
      if (stickyEl) {
        const top = parseFloat(getComputedStyle(stickyEl).top);
        if (Number.isFinite(top)) return top + stickyEl.offsetHeight;
      }

      const raw = getComputedStyle(document.documentElement)
        .getPropertyValue('--app-sticky-top')
        .trim();
      const px = parseFloat(raw);
      if (Number.isFinite(px)) return px + 48;

      const header = document.querySelector('.app-header');
      return (header?.getBoundingClientRect().height || 60) + 48;
    };

    const onScroll = () => {
      if (programmaticRef.current) return;

      const sections = [...sectionsRef.current.values()];
      if (!sections.length) return;

      const offset = readOffset();
      let best = null;
      let bestDist = Infinity;

      sections.forEach((section) => {
        const rect = section.element.getBoundingClientRect();
        const dist = Math.abs(rect.top - offset);
        if (rect.top <= offset + 40 && dist < bestDist) {
          bestDist = dist;
          best = section;
        }
      });

      if (!best) {
        const firstVisible = sections.find((section) => {
          const rect = section.element.getBoundingClientRect();
          return rect.top < window.innerHeight && rect.bottom > offset;
        });
        best = firstVisible || null;
      }

      const nextId = best?.rootCategoryId || '';
      setActiveCategoryId((prev) => (prev === nextId ? prev : nextId));
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [enabled, categories]);

  useEffect(() => () => {
    if (programmaticTimerRef.current) window.clearTimeout(programmaticTimerRef.current);
  }, []);

  return {
    activeCategoryId,
    registerSection,
    scrollToCategory,
    setActiveCategoryId,
  };
}

export default useCategoryScrollSync;
