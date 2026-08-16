import React, { Suspense, lazy } from 'react';
import { Pin } from 'lucide-react';
import StoreCard from '../../shared/StoreCard';

const HorizontalSwipe = lazy(() => import('../ui/HorizontalSwipe'));

export default function PinnedStoresCarousel({
  stores = [],
  isPinned,
  onTogglePin,
}) {
  if (!stores.length) return null;

  return (
    <section className="stores-pinned" aria-label="المتاجر المثبتة">
      <h2 className="stores-pinned__title">
        <span className="stores-pinned__title-icon" aria-hidden>
          <Pin size={15} strokeWidth={2.4} />
        </span>
        المتاجر المثبتة
      </h2>

      <Suspense fallback={<div className="stores-pinned__skeleton" aria-hidden />}>
        <HorizontalSwipe spaceBetween={10} className="stores-pinned__swipe !px-0">
          {stores.map((store) => (
            <StoreCard
              key={store._id || store.id}
              store={store}
              membershipStatus={store.membershipStatus}
              isPinned={isPinned(store._id || store.id)}
              onTogglePin={() => onTogglePin(store)}
              compact
            />
          ))}
        </HorizontalSwipe>
      </Suspense>
    </section>
  );
}
