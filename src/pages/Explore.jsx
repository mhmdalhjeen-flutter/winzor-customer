import React, { useState, useEffect, Suspense, lazy, useMemo, useCallback } from 'react';
import { ChevronLeft, Store as StoreIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import api from '../api/axios';
import StoreCard from '../shared/StoreCard';
import EmptyState from '../shared/EmptyState';
import ErrorState from '../shared/ErrorState';
import StoreRegionSuggestion from '../components/StoreRegionSuggestion';
import StoreTypeChipsBar from '../components/shared/StoreTypeChipsBar';
import NearbyRegionTitle from '../components/shared/NearbyRegionTitle';
import BrowseControlsRow from '../components/shared/BrowseControlsRow';
import PinnedStoresCarousel from '../components/stores/PinnedStoresCarousel';
import { useRegionTree } from '../hooks/useRegionTree';
import { useCategoryTree } from '../hooks/useCategories';
import { usePreferredRegion } from '../hooks/usePreferredRegion';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useCategoryScrollSync } from '../hooks/useCategoryScrollSync';
import usePinnedStores from '../hooks/usePinnedStores';
import { pathStillValid } from '../utils/regionTree';
import { queryKeys } from '../lib/queryClient';
import { normalizeStoreParentGroups } from '../utils/categoryDisplay';
import { pathToLabels } from '../utils/hierarchyTree';
import LightLoadingHint from '../shared/LightLoadingHint';

const HorizontalSwipe = lazy(() => import('../components/ui/HorizontalSwipe'));
const NearbyRegionModal = lazy(() => import('../components/home/NearbyRegionModal'));

const Explore = () => {
  const navigate = useNavigate();
  const [storesMode, setStoresMode] = useState('all');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [productQuery, setProductQuery] = useState('');
  const [regionModalOpen, setRegionModalOpen] = useState(false);
  const debouncedQ = useDebouncedValue(productQuery.trim(), 400);

  const {
    pinned,
    togglePin,
    isPinned,
  } = usePinnedStores();

  const {
    pathIds: preferredPath,
    regionId: preferredRegionId,
    hasRegion,
    save: savePreferred,
  } = usePreferredRegion();

  const {
    data: regionTree = [],
    isLoading: regionsLoading,
    isError: regionsError,
    refetch: refetchRegions,
  } = useRegionTree({ enabled: true });

  const {
    data: categoryTree = [],
    isLoading: categoriesLoading,
  } = useCategoryTree('store');

  const {
    activeCategoryId,
    registerSection,
    scrollToCategory,
  } = useCategoryScrollSync({
    categories: categoryTree,
    enabled: !debouncedQ,
    topElementId: 'stores-browse',
  });

  const handleCategorySelect = useCallback((categoryId) => {
    setSelectedCategoryId(String(categoryId || ''));
    scrollToCategory(categoryId);
  }, [scrollToCategory]);

  useEffect(() => {
    if (debouncedQ) return;
    setSelectedCategoryId(activeCategoryId);
  }, [activeCategoryId, debouncedQ]);

  const regionId = storesMode === 'nearby' ? preferredRegionId : '';
  // Browse all categories for scroll-sync (same pattern as Offers); search/region still filter.
  const searchParams = { debouncedQ, regionId, categoryId: '' };

  useEffect(() => {
    if (!preferredPath.length || !regionTree.length) return;
    if (!pathStillValid(regionTree, preferredPath)) {
      savePreferred([]);
      if (storesMode === 'nearby') setStoresMode('all');
    }
  }, [regionTree, preferredPath, storesMode, savePreferred]);

  useEffect(() => {
    if (!selectedCategoryId || !categoryTree.length || debouncedQ) return;
    const exists = (nodes) => {
      for (const n of nodes || []) {
        if (String(n._id) === String(selectedCategoryId)) return true;
        if (exists(n.children)) return true;
      }
      return false;
    };
    if (!exists(categoryTree) && selectedCategoryId !== activeCategoryId) {
      setSelectedCategoryId(activeCategoryId);
    }
  }, [categoryTree, selectedCategoryId, activeCategoryId, debouncedQ]);

  const {
    data,
    isLoading,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.storesBrowse(searchParams),
    queryFn: async () => {
      const params = {};
      if (debouncedQ) params.q = debouncedQ;
      if (regionId) params.regionId = regionId;
      const { data: response } = await api.get('/stores/browse', { params });
      return {
        groups: response.groups || [],
        parentGroups: response.parentGroups || [],
        total: response.total || 0,
        suggestion: response.suggestion || null,
      };
    },
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
  });

  const { data: allStoresTotal = 0 } = useQuery({
    queryKey: queryKeys.storesBrowse({ totalAll: true }),
    queryFn: async () => {
      const { data: response } = await api.get('/stores/browse', { params: {} });
      return response.total || 0;
    },
    staleTime: 5 * 60 * 1000,
  });

  const rawParentGroups = useMemo(() => (
    data?.parentGroups?.length
      ? data.parentGroups
      : (data?.groups || []).reduce((acc, group) => {
        const parentKey = group.parentCategoryId || group.parentCategory || group.category;
        let parentGroup = acc.find((item) => item.parentCategoryId === parentKey);
        if (!parentGroup) {
          parentGroup = {
            parentCategoryId: parentKey,
            parentCategory: group.parentCategory || group.category,
            sections: [],
          };
          acc.push(parentGroup);
        }
        parentGroup.sections.push({
          category: group.category,
          categoryId: group.categoryId,
          isParentFallback: group.isParentFallback,
          stores: group.stores || [],
        });
        return acc;
      }, [])
  ), [data?.parentGroups, data?.groups]);

  const parentGroups = useMemo(
    () => normalizeStoreParentGroups(rawParentGroups, categoryTree),
    [rawParentGroups, categoryTree],
  );
  const total = data?.total || 0;
  const suggestion = data?.suggestion || null;
  const error = queryError?.response?.data?.message || (queryError ? 'تعذّر تحميل المتاجر' : '');

  const regionLabels = useMemo(
    () => pathToLabels(regionTree, preferredPath),
    [regionTree, preferredPath],
  );
  const regionDisplayName = regionLabels[regionLabels.length - 1] || '';

  const storesById = useMemo(() => {
    const map = new Map();
    parentGroups.forEach((parentGroup) => {
      parentGroup.sections.forEach((section) => {
        section.stores.forEach((store) => {
          map.set(String(store._id), store);
        });
      });
    });
    return map;
  }, [parentGroups]);

  const pinnedStores = useMemo(() => (
    pinned.map((snapshot) => {
      const live = storesById.get(snapshot.id);
      if (live) {
        return { ...snapshot, ...live };
      }
      return { ...snapshot, _id: snapshot.id };
    })
  ), [pinned, storesById]);

  const handleSelectAll = useCallback(() => {
    setStoresMode('all');
    setRegionModalOpen(false);
  }, []);

  const handleSelectNearby = useCallback(() => {
    if (!hasRegion) {
      setRegionModalOpen(true);
      return;
    }
    setStoresMode('nearby');
  }, [hasRegion]);

  const handleEditRegion = useCallback(() => {
    setRegionModalOpen(true);
  }, []);

  const handleConfirmRegion = useCallback((pathIds) => {
    if (!pathIds?.length) return;
    savePreferred(pathIds);
    setStoresMode('nearby');
    setRegionModalOpen(false);
  }, [savePreferred]);

  const applySuggestionRegion = (id) => {
    if (!id) return;
    savePreferred([String(id)]);
    setStoresMode('nearby');
  };

  return (
    <div id="stores-browse" className="stores-page browse-page pb-28 text-right" dir="rtl">
      <div className="page-shell stores-page__toolbar">
        <div className="stores-page__header">
          <h1 className="stores-page__title">
            <span className="stores-page__title-icon" aria-hidden>
              <StoreIcon size={17} strokeWidth={2.25} />
            </span>
            المتاجر
          </h1>
          <span className="stores-page__count-badge" aria-label={`${allStoresTotal} متجر`}>
            {allStoresTotal}
          </span>
        </div>

        <BrowseControlsRow
          mode={storesMode}
          hasRegion={hasRegion}
          allLabel="كل المتاجر"
          nearbyLabel="المتاجر القريبة"
          editLabel="تعديل المنطقة"
          ariaLabel="وضع المتاجر"
          onSelectAll={handleSelectAll}
          onSelectNearby={handleSelectNearby}
          onEditRegion={handleEditRegion}
          searchValue={productQuery}
          onSearchChange={setProductQuery}
          onSearchClear={() => setProductQuery('')}
          searchPlaceholder="ابحث عن متجر..."
          searchAriaLabel="بحث في المتاجر"
          searchResultsLabel="نتائج البحث"
        />

        <NearbyRegionTitle
          visible={storesMode === 'nearby'}
          entityLabel="المتاجر"
          regionName={regionDisplayName}
        />
      </div>

      <StoreTypeChipsBar
        categories={categoryTree}
        selectedId={selectedCategoryId}
        onSelect={handleCategorySelect}
        loading={categoriesLoading}
        ariaLabel="تصنيفات المتاجر"
        sticky
      />

      {isLoading && parentGroups.length === 0 && !error && (
        <LightLoadingHint label="جاري تحميل المتاجر..." />
      )}

      {!isLoading && suggestion && total === 0 && (
        <StoreRegionSuggestion
          suggestion={suggestion}
          onApply={applySuggestionRegion}
        />
      )}

      {!isLoading && error && <ErrorState message={error} onRetry={refetch} />}
      {!isLoading && !error && total === 0 && !suggestion && (
        <EmptyState
          title={debouncedQ ? 'لا متاجر مطابقة للبحث' : 'لا متاجر مطابقة'}
          description={debouncedQ ? 'جرّب كلمة بحث أخرى أو امسح البحث' : 'جرّب تغيير المنطقة أو نوع المتجر'}
        />
      )}

      {!error && !isLoading && pinnedStores.length > 0 && (
        <div className="page-shell page-shell--flush-x stores-page__pinned-wrap">
          <PinnedStoresCarousel
            stores={pinnedStores}
            isPinned={isPinned}
            onTogglePin={togglePin}
          />
        </div>
      )}

      {!error && parentGroups.length > 0 && (
        <div className="stores-page__groups page-shell page-shell--flush-x">
          <h2 className="stores-page__main-list-title">
            <span className="stores-page__group-icon" aria-hidden>
              <StoreIcon size={16} strokeWidth={2.25} />
            </span>
            المتاجر
          </h2>

          {parentGroups.map((parentGroup) => (
            <div
              key={parentGroup.parentCategoryId || parentGroup.parentCategory}
              className="stores-page__group stores-page__group-section"
              ref={(el) => registerSection({
                categoryId: parentGroup.parentCategoryId,
                parentCategoryId: parentGroup.parentCategoryId,
                categoryName: parentGroup.parentCategory,
                parentCategory: parentGroup.parentCategory,
              }, el)}
              data-category-id={parentGroup.parentCategoryId || ''}
              data-category-name={parentGroup.parentCategory || ''}
            >
              <h2 className="stores-page__group-title">
                <span className="stores-page__group-icon" aria-hidden>
                  <StoreIcon size={16} strokeWidth={2.25} />
                </span>
                {parentGroup.parentCategory}
              </h2>

              <div className="space-y-6">
                {parentGroup.sections.map((section) => {
                  const showChildTitle =
                    !section.isParentFallback
                    && section.category
                    && section.category !== parentGroup.parentCategory;

                  return (
                    <section
                      key={section.categoryId || section.category}
                      className="space-y-3"
                    >
                      {showChildTitle && (
                        <div className="flex items-center justify-between page-shell">
                          <h3 className="font-black text-gray-800">{section.category}</h3>
                          <button
                            type="button"
                            onClick={() => navigate('/stores/search')}
                            className="text-[10px] font-black text-primary flex items-center gap-1"
                          >
                            المزيد <ChevronLeft size={14} />
                          </button>
                        </div>
                      )}

                      {!showChildTitle && (
                        <div className="flex items-center justify-end page-shell">
                          <button
                            type="button"
                            onClick={() => navigate('/stores/search')}
                            className="text-[10px] font-black text-primary flex items-center gap-1"
                          >
                            المزيد <ChevronLeft size={14} />
                          </button>
                        </div>
                      )}

                      <Suspense fallback={<div className="h-40 animate-pulse bg-gray-100 rounded-2xl" />}>
                        <HorizontalSwipe spaceBetween={10} className="!px-0">
                          {section.stores.map((store) => (
                            <StoreCard
                              key={store._id}
                              store={store}
                              membershipStatus={store.membershipStatus}
                              isPinned={isPinned(store._id)}
                              onTogglePin={() => togglePin(store)}
                            />
                          ))}
                        </HorizontalSwipe>
                      </Suspense>
                    </section>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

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
          subtitle="نعرض لك المتاجر القريبة من المنطقة التي تختارها"
          confirmLabel={hasRegion ? 'حفظ المنطقة' : 'عرض المتاجر القريبة'}
        />
      </Suspense>
    </div>
  );
};

export default Explore;
