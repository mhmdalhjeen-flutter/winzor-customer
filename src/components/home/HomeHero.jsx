import React, { lazy, Suspense, useState } from 'react';
import { shouldShowPointsBanner } from '../../utils/firstAppOpen';

const PointsHelpDialog = lazy(() => import('../points/PointsHelpDialog'));

export default function HomeHero() {
  const [helpOpen, setHelpOpen] = useState(false);

  if (!shouldShowPointsBanner()) return null;

  return (
    <section className="home-hero max-w-6xl mx-auto px-1.5 sm:px-2" dir="rtl">
      <div className="home-hero__inner">
        <div className="home-hero__glow home-hero__glow--violet" aria-hidden />
        <div className="home-hero__glow home-hero__glow--amber" aria-hidden />

        <div className="relative z-10 home-hero__content py-3.5 sm:py-4 px-3 sm:px-4 gap-2.5">
          <p className="home-hero__message text-sm sm:text-base font-black text-gray-900 leading-snug text-center">
            اطلب نقاطك من كل عملية شراء
          </p>
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="home-hero__help-btn"
            aria-label="حول النقاط"
          >
            حول النقاط
          </button>
        </div>
      </div>

      <Suspense fallback={null}>
        <PointsHelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      </Suspense>
    </section>
  );
}
