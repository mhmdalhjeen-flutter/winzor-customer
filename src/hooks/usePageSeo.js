import { useEffect } from 'react';
import { applyPageSeo } from '../utils/applyPageSeo';

export default function usePageSeo(seo, enabled = true) {
  useEffect(() => {
    if (!enabled || !seo) return undefined;
    applyPageSeo(seo);
    return undefined;
  }, [
    enabled,
    seo?.title,
    seo?.description,
    seo?.canonical,
    seo?.robots,
    seo?.image,
    seo?.imageAlt,
    seo?.ogType,
    seo?.jsonLd,
  ]);
}
