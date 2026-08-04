import { useQuery } from '@tanstack/react-query';
import api from '../api/axios';

export function useRecentPointSources(limit = 3, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['pointSources', limit],
    enabled,
    queryFn: async () => {
      const { data } = await api.get('/users/me/point-sources', { params: { limit } });
      return Array.isArray(data?.sources) ? data.sources : [];
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}
