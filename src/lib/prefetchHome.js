import api from '../api/axios';
import { unwrapList } from '../utils/unwrapList';
import { queryClient, queryKeys } from './queryClient';
import {
  DEFAULT_BAZAAR_BROWSE_KEY,
  DEFAULT_HOME_FEED_KEY,
  DEFAULT_STORES_BROWSE_KEY,
} from './cacheConfig';
import { warmOfferReelImages, warmStoreBrowseImages } from '../utils/cacheImages';

export function warmFromPersistedCache() {
  const reels = queryClient.getQueryData(queryKeys.offersReels(DEFAULT_HOME_FEED_KEY));
  if (Array.isArray(reels) && reels.length) warmOfferReelImages(reels);

  const stores = queryClient.getQueryData(queryKeys.storesBrowse(DEFAULT_STORES_BROWSE_KEY));
  if (stores) warmStoreBrowseImages(stores);
}

/**
 * Warm the home feed caches in the background.
 * Nothing waits on this — pages render from cache or their own queries.
 */
export async function prefetchHomeData() {
  warmFromPersistedCache();

  await Promise.allSettled([
    queryClient.prefetchQuery({
      queryKey: queryKeys.offersReels(DEFAULT_HOME_FEED_KEY),
      queryFn: async () => {
        const { data } = await api.get('/offers/reels', { params: {} });
        return data?.reels || [];
      },
      staleTime: 60 * 1000,
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.regionTree,
      queryFn: async () => {
        const { data } = await api.get('/regions', { params: { tree: 'true' } });
        return Array.isArray(data) ? data : [];
      },
      staleTime: 5 * 60 * 1000,
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.categoryTree('store'),
      queryFn: async () => {
        const { data } = await api.get('/categories/tree', { params: { type: 'store' } });
        return Array.isArray(data) ? data : [];
      },
      staleTime: 5 * 60 * 1000,
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.storesBrowse(DEFAULT_STORES_BROWSE_KEY),
      queryFn: async () => {
        const { data: response } = await api.get('/stores/browse', { params: {} });
        return {
          groups: response.groups || [],
          parentGroups: response.parentGroups || [],
          total: response.total || 0,
          suggestion: response.suggestion || null,
        };
      },
      staleTime: 60 * 1000,
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.bazaarBrowse(DEFAULT_BAZAAR_BROWSE_KEY),
      queryFn: async () => {
        const { data } = await api.get('/bazaar', { params: {} });
        return unwrapList(data, ['listings']);
      },
      staleTime: 60 * 1000,
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.competitionsList,
      queryFn: async () => {
        const { data } = await api.get('/competitions');
        const list = unwrapList(data, ['competitions']);
        return list.filter((c) => c && c._id);
      },
      staleTime: 30 * 60 * 1000,
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.competitionsFeatured,
      queryFn: async () => {
        const { data } = await api.get('/competitions/featured');
        const list = data.competitions || (data.competition ? [data.competition] : []);
        return list.filter((c) => c && c._id);
      },
      staleTime: 30 * 60 * 1000,
    }),
    queryClient.prefetchQuery({
      queryKey: queryKeys.userCenter,
      queryFn: async () => (await api.get('/users/me/center')).data,
      staleTime: 60 * 1000,
    }),
    queryClient.prefetchQuery({
      queryKey: ['pointSources', 5],
      queryFn: async () => {
        const { data } = await api.get('/users/me/point-sources', { params: { limit: 5 } });
        return Array.isArray(data?.sources) ? data.sources : [];
      },
      staleTime: 60 * 1000,
    }),
  ]);

  warmFromPersistedCache();
}
