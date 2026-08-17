import React, { useState, useEffect, Suspense, lazy, useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../api/axios';
import { toggleSaved } from '../utils/activity';
import { normalizeSavedPayload, resolveSavedItemType, savedItemKey } from '../utils/savedItems';
import { pathStillValid } from '../utils/regionTree';
import { queryClient, queryKeys } from '../lib/queryClient';
import LightLoadingHint from '../shared/LightLoadingHint';
import HomeHero from '../components/home/HomeHero';
import ProgressiveCategoryReels from '../components/home/ProgressiveCategoryReels';
import CategoryChipsBar from '../components/shared/CategoryChipsBar';
import NearbyRegionTitle from '../components/shared/NearbyRegionTitle';
import BrowseControlsRow from '../components/shared/BrowseControlsRow';
import { useCategoryScrollSync } from '../hooks/useCategoryScrollSync';
import { useCategoryTree } from '../hooks/useCategories';
import { useRegionTree } from '../hooks/useRegionTree';
import { usePreferredRegion } from '../hooks/usePreferredRegion';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { normalizeCategoryReels } from '../utils/categoryDisplay';
import { pathToLabels } from '../utils/hierarchyTree';

const FeaturedCompetitions = lazy(() => import('../components/home/FeaturedCompetitions'));
const NearbyRegionModal = lazy(() => import('../components/home/NearbyRegionModal'));
const WelcomeDialogHost = lazy(() => import('../components/welcome/WelcomeDialogHost'));

async function fetchFavoritesPayload() {
  const { data } = await api.get('/activity/favorites');
  return normalizeSavedPayload(data);
}

function itemMatchesQuery(item, q) {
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
  return haystack.includes(q);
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
  const feedKey = { selectedRegionId };

  const {
    data: categories = [],
    isLoading: categoriesLoading,
  } = useCategoryTree('store', { enabled: deferSecondary });

  const {
    activeCategoryId,
    registerSection,
    scrollToCategory,
  } = useCategoryScrollSync({
    categories,
    enabled: deferSecondary && !debouncedSearch,
  });

  const handleCategorySelect = useCallback((categoryId) => {
    setSelectedCategoryId(String(categoryId || ''));
    scrollToCategory(categoryId);
  }, [scrollToCategory]);

  useEffect(() => {
    if (debouncedSearch) return;
    setSelectedCategoryId(activeCategoryId);
  }, [activeCategoryId, debouncedSearch]);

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
    if (!selectedCategoryId || !categories.length || debouncedSearch) return;
    const exists = (nodes) => {
      for (const n of nodes || []) {
        if (String(n._id) === String(selectedCategoryId)) return true;
        if (exists(n.children)) return true;
      }
      return false;
    };
    if (!exists(categories) && selectedCategoryId !== activeCategoryId) {
      setSelectedCategoryId(activeCategoryId);
    }
  }, [categories, selectedCategoryId, activeCategoryId, debouncedSearch]);

  const { data: favoritesData } = useQuery({
    queryKey: queryKeys.favorites,
    queryFn: fetchFavoritesPayload,
    staleTime: 60 * 1000,
    enabled: deferSecondary,
  });

  const savedKeys = favoriteIdsOverride ?? new Set(favoritesData?.savedKeys ?? []);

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
    if (debouncedSearch) {
      next = filterReelsByQuery(next, debouncedSearch);
    }
    return next;
  }, [normalizedReels, debouncedSearch]);

  const handleToggleFavorite = useCallback(async (item) => {
    const itemType = resolveSavedItemType(item);
    const key = savedItemKey(itemType, item._id);
    const targetType = itemType === 'product' ? 'Product' : 'Offer';

    setFavoriteIdsOverride((prev) => {
      const base = prev ?? new Set(favoritesData?.savedKeys ?? []);
      const next = new Set(base);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });

    queryClient.setQueryData(queryKeys.favorites, (prev) => {
      if (!prev) return prev;
      const savedKeys = [...(prev.savedKeys || [])];
      const items = [...(prev.items || [])];
      const existingIdx = savedKeys.indexOf(key);

      if (existingIdx >= 0) {
        savedKeys.splice(existingIdx, 1);
        const itemIdx = items.findIndex(
          (row) => savedItemKey(resolveSavedItemType(row), row._id) === key,
        );
        if (itemIdx >= 0) items.splice(itemIdx, 1);
      } else {
        savedKeys.unshift(key);
        items.unshift({ ...item, __itemType: itemType });
      }

      return { ...prev, savedKeys, items };
    });

    try {
      await toggleSaved(targetType, item._id);
      queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
    } catch {
      setFavoriteIdsOverride(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
    }
  }, [favoritesData?.savedKeys]);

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
    <div className="page-shell grid grid-cols-1 md:grid-cols-2 gap-2">
      <div className="h-[4.75rem] rounded-[16px] bg-white border border-gray-100 shadow-sm animate-pulse" />
      <div className="h-[4.75rem] rounded-[16px] bg-white border border-gray-100 shadow-sm animate-pulse hidden md:block" />
    </div>
  );

  return (
    <div className="relative min-h-screen browse-page browse-page--home">
      <div className="fixed inset-0 z-0 home-premium-bg" aria-hidden />

      <div className="relative z-10 home-page-stack pb-20">
        <h1 className="sr-only">WinGold Store | عالم التسوق غزة</h1>
        <Suspense fallback={null}>
          <WelcomeDialogHost />
        </Suspense>
        <HomeHero />

        <Suspense fallback={competitionsPlaceholder}>
          <div data-onboarding="prize-draw" className="home-competitions-wrap page-shell">
            <FeaturedCompetitions />
          </div>
        </Suspense>

        <section id="home-offers" data-onboarding="home" className="home-offers-section scroll-mt-4" aria-labelledby="home-offers-heading">
          <h2 id="home-offers-heading" className="sr-only">العروض</h2>
          <div className="page-shell home-offers-toolbar">
            <BrowseControlsRow
              mode={offersMode}
              hasRegion={hasRegion}
              allLabel="كل العروض"
              nearbyLabel="العروض القريبة"
              editLabel="تعديل المنطقة"
              ariaLabel="وضع العروض"
              onSelectAll={handleSelectAll}
              onSelectNearby={handleSelectNearby}
              onEditRegion={handleEditRegion}
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              onSearchClear={() => setSearchQuery('')}
              searchPlaceholder="ابحث في العروض..."
              searchAriaLabel="بحث في العروض"
              searchResultsLabel="نتائج البحث"
            />

            <NearbyRegionTitle
              visible={offersMode === 'nearby'}
              entityLabel="العروض"
              regionName={regionDisplayName}
            />
          </div>

          <CategoryChipsBar
            categories={categories}
            selectedId={selectedCategoryId}
            onSelect={handleCategorySelect}
            loading={categoriesLoading}
            ariaLabel="تصنيفات العروض"
            sticky
            variant="caramel"
            showIcons
          />

          {isLoadingOffers && (
            <LightLoadingHint variant="light" label="جاري تحميل العروض..." />
          )}

          {!isLoadingOffers && !hasOffers && (
            <div className="text-center py-8 text-gray-400 font-bold text-sm">
              {debouncedSearch ? 'لا توجد عروض مطابقة للبحث' : 'لا توجد عروض مطابقة حالياً'}
            </div>
          )}

          {hasOffers && (
            <div data-onboarding="reel-viewer" className="page-shell page-shell--flush-x">
              <ProgressiveCategoryReels
                reels={displayReels}
                savedKeys={savedKeys}
                onToggleSaved={handleToggleFavorite}
                onRegisterSection={registerSection}
              />
            </div>
          )}
        </section>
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
