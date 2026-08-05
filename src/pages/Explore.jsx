import React, { useState, useEffect, Suspense, lazy, useMemo, useCallback } from 'react';
import { Search, ChevronLeft, Store as StoreIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import api from '../api/axios';
import StoreCard from '../shared/StoreCard';
import EmptyState from '../shared/EmptyState';
import ErrorState from '../shared/ErrorState';
import StoreRegionSuggestion from '../components/StoreRegionSuggestion';
import ProximityModeSeg from '../components/shared/ProximityModeSeg';
import CategoryChipsBar from '../components/shared/CategoryChipsBar';
import NearbyRegionTitle from '../components/shared/NearbyRegionTitle';
import { useRegionTree } from '../hooks/useRegionTree';
import { useCategoryTree } from '../hooks/useCategories';
import { usePreferredRegion } from '../hooks/usePreferredRegion';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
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

  const regionId = storesMode === 'nearby' ? preferredRegionId : '';
  const categoryId = selectedCategoryId || '';
  const searchParams = { debouncedQ, regionId, categoryId };

  useEffect(() => {
    if (!preferredPath.length || !regionTree.length) return;
    if (!pathStillValid(regionTree, preferredPath)) {
      savePreferred([]);
      if (storesMode === 'nearby') setStoresMode('all');
    }
  }, [regionTree, preferredPath, storesMode, savePreferred]);

  useEffect(() => {
    if (!selectedCategoryId || !categoryTree.length) return;
    const exists = (nodes) => {
      for (const n of nodes || []) {
        if (String(n._id) === String(selectedCategoryId)) return true;
        if (exists(n.children)) return true;
      }
      return false;
    };
    if (!exists(categoryTree)) setSelectedCategoryId('');
  }, [categoryTree, selectedCategoryId]);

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
      if (categoryId) params.categoryId = categoryId;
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
    <div className="space-y-4 pb-28 text-right" dir="rtl">
      <div className="space-y-2.5">
        <div className="flex items-end justify-between gap-2 px-0.5">
          <div className="min-w-0">
            <h1 className="text-xl font-black text-gray-900 flex items-center gap-2">
              <StoreIcon size={20} className="text-primary shrink-0" />
              المتاجر
            </h1>
            <p className="text-xs text-gray-400 font-bold mt-0.5">{total} متجر نشط</p>
          </div>
        </div>

        <ProximityModeSeg
          mode={storesMode}
          hasRegion={hasRegion}
          allLabel="كل المتاجر"
          nearbyLabel="المتاجر القريبة"
          editLabel="تعديل المنطقة"
          ariaLabel="وضع المتاجر"
          onSelectAll={handleSelectAll}
          onSelectNearby={handleSelectNearby}
          onEditRegion={handleEditRegion}
        />

        <NearbyRegionTitle
          visible={storesMode === 'nearby'}
          entityLabel="المتاجر"
          regionName={regionDisplayName}
        />

        <CategoryChipsBar
          categories={categoryTree}
          selectedId={selectedCategoryId}
          onSelect={setSelectedCategoryId}
          loading={categoriesLoading}
          ariaLabel="تصنيفات المتاجر"
        />

        <div className="relative">
          <Search
            size={18}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
          />
          <input
            type="search"
            value={productQuery}
            onChange={(e) => setProductQuery(e.target.value)}
            placeholder="ابحث عن متجر..."
            className="w-full border border-gray-200 bg-white rounded-2xl py-2.5 pr-10 pl-3 text-sm font-bold text-gray-900 placeholder:text-gray-400 outline-none focus:border-primary/40 focus:ring-2 focus:ring-primary/10 shadow-sm"
          />
        </div>
      </div>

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
        <EmptyState title="لا متاجر مطابقة" description="جرّب تغيير المنطقة أو نوع المتجر" />
      )}

      {!error && parentGroups.length > 0 && (
        <div className="space-y-8">
          {parentGroups.map((parentGroup) => (
            <div key={parentGroup.parentCategoryId || parentGroup.parentCategory} className="space-y-5">
              <h2 className="text-xl font-black text-gray-900 px-1 flex items-center gap-2">
                <StoreIcon size={20} className="text-primary" />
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
                        <div className="flex items-center justify-between px-1">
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
                        <div className="flex items-center justify-end px-1">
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
                        <HorizontalSwipe spaceBetween={10} className="!px-1">
                          {section.stores.map((store) => (
                            <StoreCard
                              key={store._id}
                              store={store}
                              membershipStatus={store.membershipStatus}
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
