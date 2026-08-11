import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Store } from 'lucide-react';
import api from '../../api/axios';
import { queryKeys } from '../../lib/queryClient';

export default function MyStorePanel() {
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['stores', 'my'],
    queryFn: async () => {
      const { data: res } = await api.get('/stores/my');
      return res;
    },
    staleTime: 60 * 1000,
  });

  const store = data?.store;
  if (isLoading || !store?._id) return null;

  return (
    <section className="my-store-panel" dir="rtl">
      <div className="my-store-panel__head">
        <span className="my-store-panel__icon" aria-hidden>
          <Store size={16} strokeWidth={2.2} />
        </span>
        <div>
          <h3 className="my-store-panel__title">متجري</h3>
          <p className="my-store-panel__name">{store.name}</p>
        </div>
      </div>
      <button
        type="button"
        className="my-store-panel__browse"
        onClick={() => navigate(`/store/${store._id}`)}
      >
        <ExternalLink size={15} strokeWidth={2.2} aria-hidden />
        تصفح متجري
      </button>
    </section>
  );
}
