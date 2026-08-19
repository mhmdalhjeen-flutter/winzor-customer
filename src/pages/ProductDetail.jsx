import { useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, MessageCircle } from 'lucide-react';
import api from '../api/axios';
import StarRating from '../components/StarRating';
import LoadingSpinner from '../shared/LoadingSpinner';
import ErrorState from '../shared/ErrorState';
import { useToast } from '../shared/Toast';
import { logActivity } from '../utils/activity';
import { queryKeys } from '../lib/queryClient';
import { findCartRow } from '../utils/cartHelpers';
import useCartSummary from '../hooks/useCartSummary';
import useCartMutations from '../hooks/useCartMutations';
import ItemPurchaseControls from '../components/purchase/ItemPurchaseControls';
import { resolveProductImage } from '../utils/mediaUrl';
import { formatPriceWithUnit } from '../utils/currency';
import { recordRecentlyViewed } from '../utils/recentlyViewed';
import usePageSeo from '../hooks/usePageSeo';
import { absoluteUrl, brandTitle, truncateDescription } from '../config/seo';
import { toAbsoluteSeoImage } from '../utils/applyPageSeo';

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { data: cartStats } = useCartSummary();
  const { addToCart, updateLine, confirmDialog } = useCartMutations();

  const {
    data: product,
    isLoading: loading,
    isError,
    error: productError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.productDetail(id),
    queryFn: async () => {
      const { data } = await api.get(`/products/${id}`);
      const next = data.product;
      recordRecentlyViewed({
        type: 'product',
        id: next?._id,
        title: next?.name || next?.title,
        image: resolveProductImage(next),
        price: formatPriceWithUnit(next?.price, next?.currency, next?.priceUnit),
      });
      logActivity('view_product', {
        targetType: 'Product',
        targetId: next?._id,
        meta: {
          category: next?.category,
          region: next?.store?.region,
        },
      });
      return next;
    },
    enabled: Boolean(id),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const error = isError
    ? (productError?.response?.data?.message || 'تعذّر التحميل')
    : '';

  const handlePurchaseAdd = (payload) => {
    if (unavailable) return;
    addToCart({ item: product, itemType: 'product', store: product.store, ...payload });
  };

  const handlePurchaseUpdate = (payload) => {
    if (unavailable) return;
    updateLine({
      itemId: product._id,
      itemType: 'product',
      ...payload,
    });
  };

  const contact = () => {
    const owner = product?.store?.owner;
    const ownerId = owner?._id || owner;
    if (!ownerId) { toast('لا يمكن التواصل', 'error'); return; }
    localStorage.setItem('chatContext', JSON.stringify({
      recipientId: ownerId,
      context: {
        itemId: product._id,
        itemType: 'Product',
        itemName: product.name,
        itemImage: resolveProductImage(product, { width: 300 }) || '',
      },
    }));
    navigate('/chat');
  };

  const productSeo = useMemo(() => {
    if (!product || !id) return null;
    const storeName = product.store?.name;
    const fallbackDescription = storeName
      ? `${product.name} — منتج من ${storeName} على Win Gold في غزة.`
      : `${product.name} — منتج على Win Gold في غزة.`;
    return {
      title: brandTitle(product.name),
      description: truncateDescription(product.description || fallbackDescription),
      canonical: absoluteUrl(`/product/${id}`),
      robots: 'index, follow',
      image: toAbsoluteSeoImage(resolveProductImage(product, { width: 512 })),
      imageAlt: product.name,
    };
  }, [product, id]);

  usePageSeo(productSeo, Boolean(productSeo));

  if (loading) return <LoadingSpinner />;
  if (error || !product) {
    return (
      <ErrorState
        message={error || 'العنصر غير موجود'}
        onRetry={refetch}
      />
    );
  }

  const store = product.store;
  const productImageSrc = resolveProductImage(product, { width: 600 });
  const unavailable = product.isActive === false;
  const qtyRow = findCartRow(cartStats, product._id, 'product', 'quantity');
  const priceRow = findCartRow(cartStats, product._id, 'product', 'price');

  return (
    <div className="space-y-6 pb-24 text-right" dir="rtl">
      <div className="relative h-64 bg-gray-100 rounded-b-[32px] overflow-hidden">
        {productImageSrc ? (
          <img
            src={productImageSrc}
            alt=""
            className="w-full h-full object-cover"
            width={600}
            height={400}
            loading="eager"
            fetchpriority="high"
            decoding="async"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400 font-bold">بدون صورة</div>
        )}
        <button type="button" onClick={() => navigate(-1)} className="absolute top-4 right-4 bg-white/30 backdrop-blur p-2 rounded-xl text-white">
          <ChevronRight size={24} />
        </button>
      </div>

      <div className="px-4 space-y-4">
        <h1 className="text-2xl font-black text-gray-900">{product.name}</h1>
        <p className="text-2xl font-black text-primary">{formatPriceWithUnit(product.price, product.currency, product.priceUnit)}</p>
        <StarRating targetType="product" targetId={product._id} ratingAvg={product.ratingAvg} ratingCount={product.ratingCount} />

        {product.description && (
          <p className="text-sm text-gray-600 bg-white p-4 rounded-2xl border border-gray-100">{product.description}</p>
        )}

        {store && (
          <button
            type="button"
            onClick={() => navigate(`/store/${store._id || store}`)}
            className="w-full bg-white p-4 rounded-2xl border border-gray-100 text-right font-black text-sm text-gray-800"
          >
            المتجر: {store.name || 'عرض المتجر'}
          </button>
        )}

        {unavailable && (
          <p className="text-sm font-bold text-slate-500 bg-slate-100 p-3 rounded-2xl text-center">غير متوفر حالياً</p>
        )}

        <div className="bg-white p-4 rounded-2xl border border-gray-100 space-y-3">
          {!unavailable && (
            <ItemPurchaseControls
              item={product}
              itemType="product"
              currency={product.currency}
              compact={false}
              currentQty={qtyRow?.quantity || 0}
              currentAmount={priceRow?.requestedAmount ?? priceRow?.lineTotal ?? 0}
              onAdd={handlePurchaseAdd}
              onUpdate={handlePurchaseUpdate}
            />
          )}
          <button type="button" onClick={contact} className="w-full border-2 border-gray-100 rounded-2xl py-3 flex items-center justify-center gap-2 font-bold text-gray-700">
            <MessageCircle size={20} />
            تواصل مع المتجر
          </button>
        </div>
      </div>
      {confirmDialog}
    </div>
  );
};

export default ProductDetail;
