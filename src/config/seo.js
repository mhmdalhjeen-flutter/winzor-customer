import { BRAND_VERSION } from '../utils/brandAssets';

export const SITE_ORIGIN = 'https://wingolgmoll.com';

export const BRAND_TITLE = 'WinGold Store | عالم التسوق غزة';
export const BRAND_SHORT = 'WinGold Store';
export const ORGANIZATION_NAME = 'Win Gold';

export const HOME_DESCRIPTION =
  'WinGold Store | عالم التسوق غزة — أكثر من 20 نوعًا من المتاجر، عروض مميزة، سحوبات، نقاط وخدمة توصيل.';

export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/brand/logo-512.webp?v=${BRAND_VERSION}`;

export function brandTitle(pageTitle) {
  if (!pageTitle || pageTitle === BRAND_TITLE) return BRAND_TITLE;
  return `${pageTitle} | ${BRAND_SHORT}`;
}

export function absoluteUrl(pathname = '/') {
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${SITE_ORIGIN}${path === '/' ? '/' : path}`;
}

export function truncateDescription(text, maxLength = 160) {
  if (!text || typeof text !== 'string') return '';
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trim()}…`;
}

const STATIC_ROUTE_SEO = {
  '/': {
    title: BRAND_TITLE,
    description: HOME_DESCRIPTION,
    robots: 'index, follow',
  },
  '/intro': {
    title: brandTitle('مرحبًا'),
    description: HOME_DESCRIPTION,
    robots: 'index, follow',
  },
  '/about': {
    title: brandTitle('عن التطبيق'),
    description:
      'تعرّف على Win Gold | عالم التسوق — منصة التسوق الإلكتروني في غزة للمتاجر والعروض والسحوبات وخدمة التوصيل.',
    robots: 'index, follow',
  },
  '/about-wingold': {
    title: brandTitle('ماذا تعرف عن WinGold؟'),
    description:
      'تعرّف على Win Gold | عالم التسوق — منصة التسوق الإلكتروني في غزة للمتاجر والعروض والسحوبات وخدمة التوصيل.',
    robots: 'index, follow',
  },
  '/explore': {
    title: brandTitle('استكشف'),
    description:
      'استكشف متاجر غزة والعروض والمنتجات على Win Gold — التسوق الإلكتروني في غزة مع توصيل من المتاجر.',
    robots: 'index, follow',
  },
  '/marketplace': {
    title: brandTitle('السوق'),
    description:
      'تسوّق من السوق العام على Win Gold في غزة — منتجات متنوعة من بائعين موثوقين مع خدمة توصيل.',
    robots: 'index, follow',
  },
  '/stores/search': {
    title: brandTitle('المتاجر'),
    description:
      'ابحث عن متاجر غزة على Win Gold — أكثر من 20 نوعًا من المتاجر الإلكترونية في غزة.',
    robots: 'index, follow',
  },
  '/stores/points': {
    title: brandTitle('متاجر النقاط'),
    description:
      'متاجر برنامج النقاط على Win Gold — تسوّق واجمع نقاطًا للمشاركة في السحوبات والمسابقات.',
    robots: 'index, follow',
  },
  '/competitions': {
    title: brandTitle('المسابقات'),
    description:
      'شارك في مسابقات Win Gold في غزة — سحوبات ونقاط ومكافآت من متاجر التسوق الإلكتروني.',
    robots: 'index, follow',
  },
  '/draws': {
    title: brandTitle('السحوبات'),
    description:
      'سحوبات Win Gold في غزة — شارك بالنقاط في سحوبات المتاجر وتابع فرص الفوز على منصة التسوق.',
    robots: 'index, follow',
  },
  '/chests': {
    title: brandTitle('صناديق الكنز'),
    description: 'صناديق الكنز على Win Gold — فرص إضافية للفوز أثناء التسوق في غزة.',
    robots: 'index, follow',
  },
  '/honor': {
    title: brandTitle('لوحة الشرف'),
    description: 'لوحة الشرف على Win Gold — أبرز المشاركين والإنجازات في منصة التسوق.',
    robots: 'index, follow',
  },
  '/privacy': {
    title: brandTitle('سياسة الخصوصية'),
    description: 'سياسة الخصوصية لمنصة Win Gold | عالم التسوق.',
    robots: 'index, follow',
  },
  '/terms': {
    title: brandTitle('الشروط والأحكام'),
    description: 'الشروط والأحكام لاستخدام Win Gold | عالم التسوق.',
    robots: 'index, follow',
  },
  '/data-deletion': {
    title: brandTitle('حذف البيانات'),
    description: 'إرشادات حذف بيانات الحساب على Win Gold | عالم التسوق.',
    robots: 'index, follow',
  },
  '/login': {
    title: brandTitle('تسجيل الدخول'),
    description: 'سجّل الدخول إلى Win Gold | عالم التسوق.',
    robots: 'noindex, nofollow',
  },
  '/register': {
    title: brandTitle('إنشاء حساب'),
    description: 'أنشئ حسابًا على Win Gold | عالم التسوق.',
    robots: 'noindex, nofollow',
  },
  '/verify-email': {
    title: brandTitle('تأكيد البريد'),
    robots: 'noindex, nofollow',
  },
  '/forgot-password': {
    title: brandTitle('استعادة كلمة المرور'),
    robots: 'noindex, nofollow',
  },
  '/change-password': {
    title: brandTitle('تغيير كلمة المرور'),
    robots: 'noindex, nofollow',
  },
  '/center': {
    title: brandTitle('حسابي'),
    robots: 'noindex, nofollow',
  },
  '/cart': {
    title: brandTitle('سلة التسوق'),
    robots: 'noindex, nofollow',
  },
  '/inventory': {
    title: brandTitle('المخزون'),
    robots: 'noindex, nofollow',
  },
  '/favorites': {
    title: brandTitle('المفضلة'),
    robots: 'noindex, nofollow',
  },
  '/notifications': {
    title: brandTitle('الإشعارات'),
    robots: 'noindex, nofollow',
  },
  '/orders-delivery': {
    title: brandTitle('الطلبات والتوصيل'),
    robots: 'noindex, nofollow',
  },
  '/chat': {
    title: brandTitle('المحادثات'),
    robots: 'noindex, nofollow',
  },
};

const DYNAMIC_ROUTE_FALLBACKS = [
  {
    test: (path) => /^\/store\/[^/]+$/.test(path) || /^\/stores\/[^/]+$/.test(path),
    title: brandTitle('متجر'),
    description: 'تفاصيل متجر على Win Gold — التسوق الإلكتروني في غزة.',
  },
  {
    test: (path) => /^\/offer\/[^/]+$/.test(path),
    title: brandTitle('عرض'),
    description: 'عرض تسوق على Win Gold في غزة — تفاصيل العرض والمتجر.',
  },
  {
    test: (path) => /^\/product\/[^/]+$/.test(path),
    title: brandTitle('منتج'),
    description: 'منتج على Win Gold — التسوق الإلكتروني في غزة.',
  },
  {
    test: (path) => /^\/competitions\/[^/]+$/.test(path),
    title: brandTitle('مسابقة'),
    description: 'مسابقة على Win Gold — شارك بالنقاط في سحوبات التسوق.',
  },
  {
    test: (path) => /^\/marketplace\/[^/]+$/.test(path),
    title: brandTitle('إعلان السوق'),
    description: 'إعلان في السوق العام على Win Gold في غزة.',
  },
];

const PRIVATE_PREFIXES = [
  '/checkout/',
  '/delivery/',
  '/orders/',
  '/orders-delivery',
  '/chat/',
];

export function isPrivatePath(pathname) {
  if (STATIC_ROUTE_SEO[pathname]?.robots?.includes('noindex')) return true;
  return PRIVATE_PREFIXES.some(
    (prefix) => pathname === prefix.replace(/\/$/, '') || pathname.startsWith(prefix),
  );
}

export function getRouteSeo(pathname) {
  const path = pathname.split('?')[0].split('#')[0] || '/';

  if (STATIC_ROUTE_SEO[path]) {
    return {
      ...STATIC_ROUTE_SEO[path],
      canonical: absoluteUrl(path),
      image: DEFAULT_OG_IMAGE,
    };
  }

  if (isPrivatePath(path)) {
    return {
      title: brandTitle('Win Gold'),
      description: HOME_DESCRIPTION,
      canonical: absoluteUrl(path),
      robots: 'noindex, nofollow',
      image: DEFAULT_OG_IMAGE,
    };
  }

  const dynamicFallback = DYNAMIC_ROUTE_FALLBACKS.find((entry) => entry.test(path));
  if (dynamicFallback) {
    return {
      ...dynamicFallback,
      canonical: absoluteUrl(path),
      robots: 'index, follow',
      image: DEFAULT_OG_IMAGE,
    };
  }

  return {
    title: BRAND_TITLE,
    description: HOME_DESCRIPTION,
    canonical: absoluteUrl(path),
    robots: 'index, follow',
    image: DEFAULT_OG_IMAGE,
  };
}

export const HOME_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: BRAND_TITLE,
      alternateName: ['WinGold Store', 'Win Gold', 'WG', 'وين جولد'],
      url: `${SITE_ORIGIN}/`,
      inLanguage: 'ar',
    },
    {
      '@type': 'Organization',
      name: ORGANIZATION_NAME,
      url: `${SITE_ORIGIN}/`,
      logo: DEFAULT_OG_IMAGE,
    },
  ],
};
