import React, { useState, useEffect, Suspense, lazy, useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../api/axios';
import { toggleFavorite } from '../utils/activity';
import { pathStillValid } from '../utils/regionTree';
import { queryClient, queryKeys } from '../lib/queryClient';
import LightLoadingHint from '../shared/LightLoadingHint';
import HomeHero from '../components/home/HomeHero';
import ProgressiveCategoryReels from '../components/home/ProgressiveCategoryReels';
import ProximityModeSeg from '../components/shared/ProximityModeSeg';
import CategoryChipsBar from '../components/shared/CategoryChipsBar';
import NearbyRegionTitle from '../components/shared/NearbyRegionTitle';
import ExpandableSearchField from '../components/shared/ExpandableSearchField';
import { useCategoryTree } from '../hooks/useCategories';
import { useRegionTree } from '../hooks/useRegionTree';
import { usePreferredRegion } from '../hooks/usePreferredRegion';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { normalizeCategoryReels, buildCategoryMaps } from '../utils/categoryDisplay';
import { pathToLabels } from '../utils/hierarchyTree';

const FeaturedCompetitions = lazy(() => import('../components/home/FeaturedCompetitions'));
const NearbyRegionModal = lazy(() => import('../components/home/NearbyRegionModal'));

async function fetchFavoritesPayload() {
  const { data } = await api.get('/activity/favorites');
  return {
    favorites: data?.favorites || [],
    favoriteIds: (data?.favoriteIds || []).map(String),
  };
}

function reelMatchesCategory(reel, categoryId, maps) {
  if (!reel || !categoryId) return false;
  if (String(reel.categoryId) === String(categoryId)) return true;
  if (String(reel.parentCategoryId) === String(categoryId)) return true;

  const { byId } = maps;
  let node = byId.get(String(reel.categoryId));
  while (node) {
    if (String(node._id) === String(categoryId)) return true;
    const parentId = node.parent || node.parentId;
    if (!parentId) break;
    node = byId.get(String(parentId));
  }
  return false;
}

function itemMatchesQuery(item, query) {
  const haystack = [
    item?.title,
    item?.name,
    item?.storeName,
    item?.store?.name,
    item?.description,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(query);
}

function filterReelsByQuery(reels, query) {
  if (!query) return reels;
  const q = query.toLowerCase();
  return reels
    .map((reel) => {
      const offers = (reel.offers || []).filter((item) => itemMatchesQuery(item, q));
      const products = (reel.products || []).filter((item) => itemMatchesQuery(item, q));
      const categoryMatch = [
        reel.categoryName,
        reel.parentCategoryName,
      ].some((name) => String(name || '').toLowerCase().includes(q));

      if (!offers.length && !products.length && !categoryMatch) return null;
      return {
        ...reel,
        offers,
        products,
      };
    })
    .filter(Boolean);
}

const Home = () => {
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [offersMode, setOffersMode] = useState('all');
  const [regionModalOpen, setRegionModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 300);
  const [favoriteIdsOverride, setFavoriteIdsOverride] = useState(null);
  const [deferSecondary, setDeferSecondary] = useState(() => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem('app-startup-splash-done') === '1';
  });

  const {
    pathIds: preferredPath,
    regionId: preferredRegionId,
    hasRegion,
    save: savePreferred,
  } = usePreferredRegion();

  useEffect(() => {
    let idleId;
    let timeoutId;
    const enable = () => setDeferSecondary(true);
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(enable, { timeout: 1200 });
    } else {
      timeoutId = window.setTimeout(enable, 400);
    }
    return () => {
      if (idleId != null && window.cancelIdleCallback) window.cancelIdleCallback(idleId);
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, []);

  const selectedRegionId = offersMode === 'nearby' ? preferredRegionId : '';
  const feedKey = { selectedCategoryId, selectedRegionId };

  const {
    data: categories = [],
    isLoading: categoriesLoading,
  } = useCategoryTree('store', { enabled: deferSecondary });

  const {
    data: regionTree = [],
    isLoading: regionsLoading,
    isError: regionsError,
    refetch: refetchRegions,
  } = useRegionTree({ enabled: deferSecondary || regionModalOpen });

  useEffect(() => {
    if (!preferredPath.length || !regionTree.length) return;
    if (!pathStillValid(regionTree, preferredPath)) {
      savePreferred([]);
      if (offersMode === 'nearby') setOffersMode('all');
    }
  }, [regionTree, preferredPath, offersMode, savePreferred]);

  useEffect(() => {
    if (!selectedCategoryId || !categories.length) return;
    const exists = (nodes) => {
      for (const n of nodes || []) {
        if (String(n._id) === String(selectedCategoryId)) return true;
        if (exists(n.children)) return true;
      }
      return false;
    };
    if (!exists(categories)) setSelectedCategoryId('');
  }, [categories, selectedCategoryId]);

  const { data: favoritesData } = useQuery({
    queryKey: queryKeys.favorites,
    queryFn: fetchFavoritesPayload,
    staleTime: 60 * 1000,
    enabled: deferSecondary,
  });

  const favoriteIds = favoriteIdsOverride ?? new Set(favoritesData?.favoriteIds ?? []);

  const { data: reelsData, isLoading: reelsLoading } = useQuery({
    queryKey: queryKeys.offersReels(feedKey),
    queryFn: async () => {
      const params = {};
      if (selectedRegionId) params.region = selectedRegionId;
      const { data } = await api.get('/offers/reels', { params });
      return data?.reels || [];
    },
    enabled: true,
    staleTime: 60 * 1000,
  });

  const normalizedReels = useMemo(
    () => normalizeCategoryReels(reelsData || [], categories),
    [reelsData, categories],
  );

  const displayReels = useMemo(() => {
    let next = normalizedReels;
    if (selectedCategoryId) {
      const maps = buildCategoryMaps(categories);
      next = next.filter((reel) => reelMatchesCategory(reel, selectedCategoryId, maps));
    }
    if (debouncedSearch) {
      next = filterReelsByQuery(next, debouncedSearch);
    }
    return next;
  }, [normalizedReels, selectedCategoryId, categories, debouncedSearch]);

  const handleToggleFavorite = useCallback(async (offer) => {
    const id = String(offer._id);
    setFavoriteIdsOverride((prev) => {
      const base = prev ?? new Set(favoritesData?.favoriteIds ?? []);
      const next = new Set(base);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
    try {
      await toggleFavorite(offer._id);
      queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
    } catch {
      setFavoriteIdsOverride(null);
    }
  }, [favoritesData?.favoriteIds]);

  const regionLabels = useMemo(
    () => pathToLabels(regionTree, preferredPath),
    [regionTree, preferredPath],
  );
  const regionDisplayName = regionLabels[regionLabels.length - 1] || '';

  const handleSelectAll = useCallback(() => {
    setOffersMode('all');
    setRegionModalOpen(false);
  }, []);

  const handleSelectNearby = useCallback(() => {
    if (!hasRegion) {
      setRegionModalOpen(true);
      return;
    }
    setOffersMode('nearby');
  }, [hasRegion]);

  const handleEditRegion = useCallback(() => {
    setRegionModalOpen(true);
  }, []);

  const handleConfirmRegion = useCallback((pathIds) => {
    if (!pathIds?.length) return;
    savePreferred(pathIds);
    setOffersMode('nearby');
    setRegionModalOpen(false);
  }, [savePreferred]);

  const isLoadingOffers = reelsLoading;
  const hasOffers = displayReels?.length > 0;

  const competitionsPlaceholder = (
    <div className="max-w-6xl mx-auto px-1.5 sm:px-2 grid grid-cols-1 md:grid-cols-2 gap-2">
      <div className="h-[4.75rem] rounded-[16px] bg-white border border-gray-100 shadow-sm animate-pulse" />
      <div className="h-[4.75rem] rounded-[16px] bg-white border border-gray-100 shadow-sm animate-pulse hidden md:block" />
    </div>
  );

  return (
    <div className="relative min-h-screen">
      <div className="fixed inset-0 z-0 home-premium-bg" aria-hidden />

      <div className="relative z-10 home-page-stack pb-20">
        <HomeHero />

        <Suspense fallback={competitionsPlaceholder}>
          <div data-onboarding="prize-draw" className="home-competitions-wrap">
            <FeaturedCompetitions />
          </div>
        </Suspense>

        <div id="home-offers" data-onboarding="home" className="max-w-6xl mx-auto home-offers-section scroll-mt-4">
          <div className="px-1.5 sm:px-2 home-offers-toolbar">
            <div className="home-section-heading-row">
              <h2 className="home-section-heading">العروض</h2>
              <ExpandableSearchField
                value={searchQuery}
                onChange={setSearchQuery}
                onClear={() => setSearchQuery('')}
                placeholder="ابحث في العروض..."
                ariaLabel="بحث في العروض"
                resultsLabel="نتائج البحث"
              />
            </div>

            <ProximityModeSeg
              mode={offersMode}
              hasRegion={hasRegion}
              allLabel="كل العروض"
              nearbyLabel="العروض القريبة"
              editLabel="تعديل المنطقة"
              ariaLabel="وضع العروض"
              onSelectAll={handleSelectAll}
              onSelectNearby={handleSelectNearby}
              onEditRegion={handleEditRegion}
            />

            <NearbyRegionTitle
              visible={offersMode === 'nearby'}
              entityLabel="العروض"
              regionName={regionDisplayName}
            />

            <CategoryChipsBar
              categories={categories}
              selectedId={selectedCategoryId}
              onSelect={setSelectedCategoryId}
              loading={categoriesLoading}
              ariaLabel="تصنيفات العروض"
            />
          </div>

          {isLoadingOffers && (
            <LightLoadingHint variant="light" label="جاري تحميل العروض..." />
          )}

          {!isLoadingOffers && !hasOffers && (
            <div className="text-center py-8 text-gray-400 font-bold text-sm">
              {debouncedSearch ? 'لا توجد عروض مطابقة للبحث' : 'لا توجد عروض مطابقة حالياً'}
            </div>
          )}

          {hasOffers && (
            <div data-onboarding="reel-viewer">
              <ProgressiveCategoryReels
                reels={displayReels}
                favoriteIds={favoriteIds}
                onToggleFavorite={handleToggleFavorite}
              />
            </div>
          )}
        </div>
      </div>

      <Suspense fallback={null}>
        <NearbyRegionModal
          open={regionModalOpen}
          onClose={() => setRegionModalOpen(false)}
          onConfirm={handleConfirmRegion}
          regionTree={regionTree}
          initialPath={preferredPath}
          regionsLoading={regionsLoading}
          regionsError={regionsError}
          onRegionsRetry={refetchRegions}
          title={hasRegion ? 'تعديل المنطقة' : 'اختر منطقتك'}
          confirmLabel={hasRegion ? 'حفظ المنطقة' : 'عرض العروض القريبة'}
        />
      </Suspense>
    </div>
  );
};

export default Home;
