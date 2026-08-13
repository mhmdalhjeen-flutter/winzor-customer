import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { applyPageSeo } from '../../utils/applyPageSeo';
import { getRouteSeo, HOME_JSON_LD } from '../../config/seo';

const DYNAMIC_DETAIL_PATTERN =
  /^\/(?:store|stores|offer|product|competitions|marketplace)\/[^/]+$/;

export default function RouteSeoManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    const seo = getRouteSeo(pathname);
    applyPageSeo({
      ...seo,
      jsonLd: pathname === '/' ? HOME_JSON_LD : null,
    });
  }, [pathname]);

  return null;
}

export function isDynamicDetailRoute(pathname) {
  return DYNAMIC_DETAIL_PATTERN.test(pathname);
}
