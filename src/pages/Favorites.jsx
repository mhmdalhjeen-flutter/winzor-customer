import React from 'react';
import { Bookmark } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import SavedItemCard from '../components/saved/SavedItemCard';
import { getFavorites, toggleSaved } from '../utils/activity';
import { normalizeSavedPayload, resolveSavedItemType, savedItemKey } from '../utils/savedItems';
import { queryKeys } from '../lib/queryClient';
import LightLoadingHint from '../shared/LightLoadingHint';
import ErrorState from '../shared/ErrorState';

const Favorites = () => {
  const qc = useQueryClient();

  const {
    data,
    isLoading,
    isError,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.favorites,
    queryFn: async () => {
      const { data: response } = await getFavorites();
      return normalizeSavedPayload(response);
    },
    staleTime: 60 * 1000,
  });

  const items = data?.items ?? [];
  const error = queryError?.response?.data?.message || (queryError ? 'تعذّر تحميل المحفوظات' : '');

  const handleUnsave = async (item) => {
    const itemType = resolveSavedItemType(item);
    const key = savedItemKey(itemType, item._id);
    const targetType = itemType === 'product' ? 'Product' : 'Offer';

    qc.setQueryData(queryKeys.favorites, (prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: (prev.items || []).filter((row) => savedItemKey(resolveSavedItemType(row), row._id) !== key),
        savedKeys: (prev.savedKeys || []).filter((rowKey) => rowKey !== key),
      };
    });

    try {
      await toggleSaved(targetType, item._id);
    } catch {
      refetch();
    }
  };

  return (
    <div className="space-y-5 pb-24 text-right" dir="rtl">
      <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">
        <Bookmark className="text-emerald-600" size={24} fill="currentColor" /> المحفوظات
      </h1>

      {isLoading && items.length === 0 && (
        <LightLoadingHint label="جاري تحميل المحفوظات..." />
      )}

      {isError && !isLoading && (
        <ErrorState message={error} onRetry={refetch} />
      )}

      {!isLoading && !isError && items.length === 0 && (
        <div className="text-center py-16 text-gray-400 font-bold">
          لا توجد عناصر محفوظة بعد
        </div>
      )}

      {!isError && items.length > 0 && (
        <div className="saved-items-grid">
          {items.map((item) => (
            <div key={savedItemKey(resolveSavedItemType(item), item._id)} className="relative">
              <button
                type="button"
                className="saved-item-card__unsave"
                aria-label="إزالة من المحفوظات"
                onClick={() => handleUnsave(item)}
              >
                <Bookmark size={14} fill="currentColor" />
              </button>
              <SavedItemCard item={item} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Favorites;
