import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronRight, MapPin, Clock, Tag, Store as StoreIcon,
  MessageCircle, ImageOff, Bookmark
} from 'lucide-react';
import axios from '../api/axios';
import { logActivity, toggleFavorite } from '../utils/activity';
import { recordOfferView } from '../utils/offerAnalytics';
import StarRating from '../components/StarRating';
import OfferPriceDisplay from '../components/OfferPriceDisplay';
import { useVerificationGate } from '../context/VerificationGateContext';
import { useAuth } from '../context/AuthContext';
import { useAuthGate } from '../context/AuthGateContext';
import { queryClient, queryKeys } from '../lib/queryClient';
import { CART_VERIFICATION } from '../utils/verificationGateConfig';
import { AUTH_GATE_MESSAGES } from '../utils/authGateMessages';
import { addItemToCart, updateCartItemQty } from '../utils/cartActions';
import { findCartRow } from '../utils/cartHelpers';
import useCartSummary from '../hooks/useCartSummary';
import ItemPurchaseControls from '../components/purchase/ItemPurchaseControls';
import { resolveOfferImage, resolveStoreLogo, storeLogoPlaceholder } from '../utils/mediaUrl';
import { formatPrice } from '../utils/currency';
import { recordRecentlyViewed } from '../utils/recentlyViewed';
import { useToast } from '../shared/Toast';
import usePageSeo from '../hooks/usePageSeo';
import { absoluteUrl, brandTitle, truncateDescription } from '../config/seo';
import { toAbsoluteSeoImage } from '../utils/applyPageSeo';

const badge = (offer) => {
  switch (offer?.offerType) {
    case 'discount': return offer.value ? `خصم ${offer.value}%` : 'خصم';
    case 'fixed_price': return offer.value != null ? formatPrice(offer.value, offer.currency || offer.pricing?.currency) : 'سعر خاص';
    case 'free_item': return 'مجاني';
    case 'bogo': return '1+1';
    default: return 'عرض';
  }
};

const OfferDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { runWithVerification, handleApiVerificationError } = useVerificationGate();
  const { isAuth } = useAuth();
  const { runWithAuth } = useAuthGate();
  const { toast } = useToast();
  const { data: cartStats } = useCartSummary();

  const [adding, setAdding] = useState(false);
  const [favorited, setFavorited] = useState(false);
  const [favBusy, setFavBusy] = useState(false);

  const {
    data: offer,
    isLoading: loading,
    isError,
    error: offerError,
  } = useQuery({
    queryKey: queryKeys.offerDetail(id),
    queryFn: async () => {
      const { data } = await axios.get(`/offers/${id}`);
      const nextOffer = data.offer;
      recordOfferView(nextOffer?._id);
      recordRecentlyViewed({
        type: 'offer',
        id: nextOffer?._id,
        title: nextOffer?.title || nextOffer?.name,
        image: resolveOfferImage(nextOffer),
        price: badge(nextOffer),
      });
      logActivity('open_offer', {
        targetType: 'Offer',
        targetId: nextOffer?._id,
        meta: {
          category: nextOffer?.store?.category,
          region: nextOffer?.store?.region,
        },
      });
      return nextOffer;
    },
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
  });

  const error = isError
    ? (offerError?.response?.data?.message || 'تعذّر تحميل العرض')
    : '';

  const { data: favoriteData } = useQuery({
    queryKey: queryKeys.favorites,
    queryFn: async () => {
      const { data } = await axios.get('/activity/favorites');
      return {
        favorites: data?.favorites || [],
        favoriteIds: (data?.favoriteIds || []).map(String),
      };
    },
    staleTime: 60 * 1000,
    enabled: isAuth,
  });

  // معرفة حالة الحفظ الحالية من cache React Query
  useEffect(() => {
    if (favoriteData) {
      setFavorited((favoriteData?.favoriteIds || []).map(String).includes(String(id)));
    }
  }, [favoriteData, id]);

  const handleFavorite = async () => {
    if (favBusy) return;
    runWithAuth(async () => {
      setFavBusy(true);
      setFavorited((v) => !v);
      try {
        await toggleFavorite(id);
        await queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
      } catch {
        setFavorited((v) => !v);
      } finally {
        setFavBusy(false);
      }
    }, AUTH_GATE_MESSAGES.favorites);
  };

  const performAdd = async (payload) => {
    setAdding(true);
    try {
      await addItemToCart({ item: offer, itemType: 'offer', isAuth, ...payload });
      toast('تمت إضافة العنصر إلى السلة.', 'success');
    } catch (err) {
      if (handleApiVerificationError(err, () => performAdd(payload), CART_VERIFICATION)) return;
      toast(err.response?.data?.message || 'تعذّر إضافة العرض للسلة', 'error');
    } finally {
      setAdding(false);
    }
  };

  const performUpdate = async (payload) => {
    setAdding(true);
    try {
      await updateCartItemQty({ itemId: offer._id, itemType: 'offer', isAuth, ...payload });
    } catch (err) {
      if (handleApiVerificationError(err, () => performUpdate(payload), CART_VERIFICATION)) return;
      toast(err.response?.data?.message || 'تعذّر التحديث', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handlePurchaseAdd = (payload) => {
    if (adding || offer?.isActive === false) return;
    if (!isAuth) {
      performAdd(payload);
      return;
    }
    runWithVerification(() => performAdd(payload), CART_VERIFICATION);
  };

  const handlePurchaseUpdate = (payload) => {
    if (adding || offer?.isActive === false) return;
    if (!isAuth) {
      performUpdate(payload);
      return;
    }
    runWithVerification(() => performUpdate(payload), CART_VERIFICATION);
  };

  // فتح المحادثة مع صاحب المتجر — العرض كرسالة مرجعية (context banner).
  const contactStore = () => {
    const owner = offer?.store?.owner;
    const ownerId = owner?._id || owner;
    if (!ownerId) {
      alert('معلومات المتجر غير متوفّرة للتواصل');
      return;
    }
    localStorage.setItem('chatContext', JSON.stringify({
      recipientId: ownerId,
      context: {
        itemId: offer._id,
        itemType: 'Offer',
        itemName: offer.title,
        itemImage: resolveOfferImage(offer, { width: 300 }) || '',
        itemUrl: `/offer/${offer._id}`,
      },
    }));
    navigate('/chat');
  };

  const offerSeo = useMemo(() => {
    if (!offer || !id) return null;
    const storeName = offer.store?.name;
    const fallbackDescription = storeName
      ? `${offer.title} — عرض من ${storeName} على Win Gold في غزة.`
      : `${offer.title} — عرض تسوق على Win Gold في غزة.`;
    return {
      title: brandTitle(offer.title),
      description: truncateDescription(offer.description || fallbackDescription),
      canonical: absoluteUrl(`/offer/${id}`),
      robots: 'index, follow',
      image: toAbsoluteSeoImage(resolveOfferImage(offer, { width: 512 })),
      imageAlt: offer.title,
    };
  }, [offer, id]);

  usePageSeo(offerSeo, Boolean(offerSeo));

  if (loading) {
    return <div className="p-10 text-center font-black text-gray-500">جاري تحميل التفاصيل...</div>;
  }
  if (error || !offer) {
    return <div className="p-10 text-center font-black text-red-500">{error || 'العرض غير موجود'}</div>;
  }

  const offerImageSrc = resolveOfferImage(offer, { width: 600 });
  const storeLogoSrc = resolveStoreLogo(offer?.store, { width: 80 }) || storeLogoPlaceholder(offer?.store);
  const unavailable = offer.isActive === false;

  return (
    <div className="space-y-6 pb-24 text-right" dir="rtl">
      {/* رأس الصفحة مع صورة العرض */}
      <div className="relative h-72 w-full bg-gray-100">
        {offerImageSrc ? (
          <img
            src={offerImageSrc}
            className="w-full h-full object-cover rounded-b-[40px]"
            alt={offer.title}
            width={600}
            height={400}
            loading="eager"
            fetchpriority="high"
            decoding="async"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-300 rounded-b-[40px]">
            <ImageOff size={48} />
          </div>
        )}
        <div className="absolute top-4 inset-x-4 flex justify-between">
          <button onClick={() => navigate(-1)} className="bg-white/30 backdrop-blur-md p-2 rounded-xl text-white">
            <ChevronRight size={24} />
          </button>
          <div className="flex items-center gap-2 self-start">
            <button
              onClick={handleFavorite}
              aria-label={favorited ? 'إزالة من المحفوظات' : 'حفظ في المحفوظات'}
              className={`p-2 rounded-xl backdrop-blur-md transition-all ${
                favorited ? 'bg-emerald-600 text-white' : 'bg-white/30 text-white'
              }`}
            >
              <Bookmark size={20} fill={favorited ? 'currentColor' : 'none'} />
            </button>
            <span className="bg-primary text-white px-3 py-1 rounded-full text-xs font-black">
              {badge(offer)}
            </span>
          </div>
        </div>
      </div>

      <div className="px-4 space-y-4">
        <h1 className="text-2xl font-black text-gray-900 leading-tight">{offer.title}</h1>

        <OfferPriceDisplay offer={offer} className="text-gray-900" />

        <StarRating
          targetType="offer"
          targetId={offer._id}
          ratingAvg={offer.ratingAvg}
          ratingCount={offer.ratingCount}
        />

        <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-gray-400">
          {offer.expiresAt && (
            <div className="flex items-center gap-1">
              <Clock size={14} className="text-primary" /> ينتهي في {new Date(offer.expiresAt).toLocaleDateString('ar')}
            </div>
          )}
          {offer.store?.region && (
            <div className="flex items-center gap-1">
              <MapPin size={14} className="text-primary" /> {offer.store.region}{offer.store.subRegion ? ` - ${offer.store.subRegion}` : ''}
            </div>
          )}
          <div className="flex items-center gap-1"><Tag size={14} className="text-primary" /> {badge(offer)}</div>
        </div>

        {offer.description && (
          <p className="text-sm text-gray-600 leading-relaxed font-medium bg-white p-4 rounded-2xl border border-gray-100">
            {offer.description}
          </p>
        )}

        {/* كرت المتجر */}
        <div className="space-y-3 pt-2">
          <h3 className="font-black text-gray-800 text-lg">المتجر المقدّم للعرض</h3>
          <div
            onClick={() => offer.store?._id && navigate(`/store/${offer.store._id}`)}
            className="bg-white p-4 rounded-[30px] border border-gray-100 shadow-sm flex items-center justify-between active:scale-[0.98] transition-transform cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <img
                src={storeLogoSrc}
                className="w-14 h-14 rounded-2xl bg-gray-50 object-cover"
                alt=""
              />
              <div>
                <h4 className="font-black text-gray-900">{offer.store?.name || 'متجر'}</h4>
                <p className="text-[10px] text-gray-400 font-bold">{offer.store?.category || ''}</p>
                {offer.store?.isVerifiedStore && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-600 mt-1">
                    ✔ متجر موثق
                  </span>
                )}
                {offer.store?._id && (
                  <StarRating
                    targetType="store"
                    targetId={offer.store._id}
                    ratingAvg={offer.store.ratingAvg}
                    ratingCount={offer.store.ratingCount}
                    compact
                    className="mt-1"
                  />
                )}
              </div>
            </div>
            <div className="bg-primary/10 p-2 rounded-xl text-primary"><StoreIcon size={20} /></div>
          </div>
        </div>

        {unavailable && (
          <p className="text-sm font-bold text-slate-500 bg-slate-100 p-3 rounded-2xl text-center">غير متوفر حالياً</p>
        )}
        <div className="bg-white p-4 rounded-2xl border border-gray-100 space-y-3">
          {!unavailable && (
            <ItemPurchaseControls
              item={offer}
              itemType="offer"
              currency={offer.currency || offer.pricing?.currency}
              compact={false}
              busy={adding}
              currentQty={findCartRow(cartStats, offer._id, 'offer', 'quantity')?.quantity || 0}
              currentAmount={
                findCartRow(cartStats, offer._id, 'offer', 'price')?.requestedAmount
                ?? findCartRow(cartStats, offer._id, 'offer', 'price')?.lineTotal
                ?? 0
              }
              onAdd={handlePurchaseAdd}
              onUpdate={handlePurchaseUpdate}
            />
          )}
          <button
            onClick={contactStore}
            className="w-full border-2 border-gray-100 rounded-2xl py-3 flex items-center justify-center gap-2 font-bold text-gray-700"
          >
            <MessageCircle size={20} />
            تواصل
          </button>
        </div>
      </div>
    </div>
  );
};

export default OfferDetail;
