import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronRight, MapPin, Phone, MessageCircle, Bell, BellOff,
  Search, X, Info,
} from 'lucide-react';
import api from '../api/axios';
import { logActivity } from '../utils/activity';
import StarRating from '../components/StarRating';
import VerifiedBadge from '../components/marketplace/VerifiedBadge';
import StoreCatalogCard from '../components/store/StoreCatalogCard';
import StoreInfoModal from '../components/store/StoreInfoModal';
import StoreCategoryChipsBar from '../components/store/StoreCategoryChipsBar';
import LightLoadingHint from '../shared/LightLoadingHint';
import ErrorState from '../shared/ErrorState';
import { useToast } from '../shared/Toast';
import { useAuth } from '../context/AuthContext';
import { useAuthGate } from '../context/AuthGateContext';
import { AUTH_GATE_MESSAGES } from '../utils/authGateMessages';
import { pinStore } from '../utils/pinnedStores';
import {
  isStoreQrSource,
  isPendingStoreQrFor,
  savePendingStoreQr,
  clearPendingStoreQr,
} from '../utils/storeQrFlow';
import { resolveStoreCover, resolveStoreLogo, storeLogoPlaceholder, resolveOfferImage, resolveProductImage, cloudinarySrcSet } from '../utils/mediaUrl';
import { clearStoreNotifyOptOut, markStoreNotifyOptOut } from '../utils/giftActivationFlow';
import { queryKeys } from '../lib/queryClient';
import { recordVisitedStore } from '../utils/visitedStores';
import { warmStoreDetailImages } from '../utils/cacheImages';
import { formatPriceWithUnit, formatPrice } from '../utils/currency';
import { getOfferPricing } from '../components/OfferPriceDisplay';
import { getReplacementDraft, getReplacementDraftCount } from '../utils/replacementDraft';
import { computeReplacementTotals, ELECTRONIC_UNDER_BUDGET_MESSAGE } from '../utils/replacementMath';
import { fetchOrderById } from '../services/orderService';
import usePageSeo from '../hooks/usePageSeo';
import { absoluteUrl, brandTitle, truncateDescription } from '../config/seo';
import { toAbsoluteSeoImage } from '../utils/applyPageSeo';
import useCategoryScrollSync from '../hooks/useCategoryScrollSync';
import { buildStoreCategoryImageMap, getStoreCategoryImage, STORE_CATEGORY_FALLBACK_IMAGE } from '../utils/storeCategoryImages';
import '../styles/storeDetail.css';

function itemCategoryId(item) {
  const cat = item?.storeItemCategory;
  return String(cat?._id || cat || '');
}

function matchesSearch(text, query) {
  if (!query.trim()) return true;
  return (text || '').toLowerCase().includes(query.trim().toLowerCase());
}

/** Group offers/products into navigable sections — one per store item category. */
function buildCatalogSections(itemCategories = [], offers = [], products = []) {
  const byId = new Map(
    itemCategories.map((cat) => [String(cat._id), {
      categoryId: String(cat._id),
      categoryName: cat.name,
      offers: [],
      products: [],
    }]),
  );

  const uncategorized = {
    categoryId: '__uncategorized__',
    categoryName: 'بدون تصنيف',
    offers: [],
    products: [],
  };

  offers.forEach((offer) => {
    const id = itemCategoryId(offer);
    const bucket = byId.get(id) || uncategorized;
    bucket.offers.push(offer);
  });

  products.forEach((product) => {
    const id = itemCategoryId(product);
    const bucket = byId.get(id) || uncategorized;
    bucket.products.push(product);
  });

  const sections = itemCategories
    .map((cat) => byId.get(String(cat._id)))
    .filter((section) => section && (section.offers.length || section.products.length));

  if (uncategorized.offers.length || uncategorized.products.length) {
    sections.push(uncategorized);
  }

  return sections;
}

const StoreDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const replaceFor = searchParams.get('replaceFor') || '';
  const replacementMode = Boolean(replaceFor);
  const { toast } = useToast();
  const { isAuth, user } = useAuth();
  const { runWithAuth } = useAuthGate();
  const queryClient = useQueryClient();

  const [joining, setJoining] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [loggedVisit, setLoggedVisit] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [replaceTick, setReplaceTick] = useState(0);
  const [infoOpen, setInfoOpen] = useState(false);
  const qrOnboardedRef = useRef('');
  const qrPromptedRef = useRef('');

  // Needed only to price the running replacement balance in the bottom bar.
  const { data: replacedOrder } = useQuery({
    queryKey: queryKeys.orderDetail(replaceFor),
    queryFn: () => fetchOrderById(replaceFor),
    enabled: replacementMode,
    staleTime: 60 * 1000,
  });

  const searchInputRef = useRef(null);

  const {
    data,
    isLoading,
    isFetching,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.storeDetail(id),
    queryFn: async () => {
      const { data: d } = await api.get(`/stores/${id}`);
      recordVisitedStore(id);
      warmStoreDetailImages(d);
      return d;
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    networkMode: 'offlineFirst',
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (!data?.store || loggedVisit) return;
    logActivity('visit_store', {
      targetType: 'Store',
      targetId: id,
      meta: { category: data.store?.category, region: data.store?.region },
    });
    setLoggedVisit(true);
  }, [data, id, loggedVisit]);

  useEffect(() => {
    setLoggedVisit(false);
    setSearchQuery('');
    setSearchOpen(false);
    qrOnboardedRef.current = '';
    qrPromptedRef.current = '';
  }, [id]);

  const applyStoreQrOnboard = useCallback(async (store) => {
    if (!id || qrOnboardedRef.current === id) return;
    qrOnboardedRef.current = id;

    try {
      pinStore(store);
    } catch {
      /* pin is local and best-effort */
    }

    try {
      const { data: res } = await api.post(`/stores/${id}/qr-onboard`);
      queryClient.setQueryData(queryKeys.storeDetail(id), (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          isFollowingNetwork: res.isFollowingNetwork === true || res.isFollowing === true,
          isFollowing: res.isFollowing === true || prev.isFollowing,
          membershipStatus: res.membershipStatus || prev.membershipStatus,
        };
      });
      toast('تم الانضمام إلى المتجر بنجاح', 'success');
    } catch (err) {
      toast(err.response?.data?.message || 'تعذر إكمال الانضمام تلقائياً', 'error');
    } finally {
      clearPendingStoreQr();
      const params = new URLSearchParams(searchParams);
      if (params.get('src')) {
        params.delete('src');
        const qs = params.toString();
        navigate(`${window.location.pathname}${qs ? `?${qs}` : ''}`, { replace: true });
      }
    }
  }, [id, queryClient, toast, searchParams, navigate]);

  useEffect(() => {
    const fromQrParam = isStoreQrSource(searchParams);
    const fromPending = isPendingStoreQrFor(id);
    if (!id || (!fromQrParam && !fromPending)) return undefined;

    savePendingStoreQr(id);

    if (!isAuth) {
      if (qrPromptedRef.current !== id) {
        qrPromptedRef.current = id;
        runWithAuth(() => {}, AUTH_GATE_MESSAGES.storeQr);
      }
      return undefined;
    }

    if (!data?.store) return undefined;
    const ownerId = data.store.owner?._id || data.store.owner;
    if (user && ownerId && String(ownerId) === String(user._id || user.id)) {
      clearPendingStoreQr();
      return undefined;
    }
    applyStoreQrOnboard(data.store);
    return undefined;
  }, [id, isAuth, user, data?.store, searchParams, runWithAuth, applyStoreQrOnboard]);

  useEffect(() => {
    if (!searchOpen) return undefined;
    const t = window.setTimeout(() => searchInputRef.current?.focus(), 180);
    return () => window.clearTimeout(t);
  }, [searchOpen]);

  const toggleStoreFollow = () => {
    runWithAuth(async () => {
      const cached = queryClient.getQueryData(queryKeys.storeDetail(id));
      const previousFollowing = Boolean(cached?.isFollowingNetwork);
      setFollowLoading(true);
      try {
        const { data: res } = await api.post(`/stores/${id}/follow`);
        const nextFollowing = res.isFollowing === true;

        queryClient.setQueryData(queryKeys.storeDetail(id), (prev) => {
          if (!prev) return prev;
          return { ...prev, isFollowingNetwork: nextFollowing };
        });

        if (nextFollowing) {
          clearStoreNotifyOptOut(id);
          toast('تمت متابعة المتجر', 'success');
        } else {
          markStoreNotifyOptOut(id);
          toast('تم إلغاء متابعة المتجر', 'success');
        }
      } catch {
        queryClient.setQueryData(queryKeys.storeDetail(id), (prev) => {
          if (!prev) return prev;
          return { ...prev, isFollowingNetwork: previousFollowing };
        });
        toast('تعذر تحديث المتابعة، حاول مرة أخرى.', 'error');
      } finally {
        setFollowLoading(false);
      }
    }, AUTH_GATE_MESSAGES.generic);
  };

  const joinStore = async () => {
    runWithAuth(async () => {
      setJoining(true);
      try {
        const { data: res } = await api.post(`/stores/${id}/join`);
        toast(res.message, 'success');
        refetch();
      } catch (err) {
        toast(err.response?.data?.message || 'فشل الانضمام', 'error');
      } finally {
        setJoining(false);
      }
    }, AUTH_GATE_MESSAGES.generic);
  };

  const contact = () => {
    const owner = data?.store?.owner;
    const ownerId = owner?._id || owner;
    if (!ownerId) { toast('لا يمكن التواصل حالياً', 'error'); return; }
    localStorage.setItem('chatContext', JSON.stringify({
      recipientId: ownerId,
      context: { type: 'store', storeId: id, storeName: data.store.name },
    }));
    navigate('/chat');
  };

  const openWhatsApp = () => {
    const phone = data?.store?.whatsapp || data?.store?.phone;
    if (!phone) {
      toast('رقم الواتساب غير متاح', 'error');
      return;
    }
    window.open(`https://wa.me/${phone.replace(/\D/g, '')}`, '_blank');
  };

  const isSearching = Boolean(searchQuery.trim());

  const categoryRoots = useMemo(
    () => (data?.itemCategories || []).map((c) => ({ _id: c._id, name: c.name })),
    [data?.itemCategories],
  );

  const catalogSections = useMemo(
    () => buildCatalogSections(
      data?.itemCategories || [],
      data?.offers || [],
      data?.products || [],
    ),
    [data?.itemCategories, data?.offers, data?.products],
  );

  const categoryImageMap = useMemo(
    () => buildStoreCategoryImageMap(catalogSections),
    [catalogSections],
  );

  const searchResults = useMemo(() => {
    if (!isSearching) return { offers: [], products: [] };
    return {
      offers: (data?.offers || []).filter((o) => matchesSearch(o.title, searchQuery)),
      products: (data?.products || []).filter((p) => matchesSearch(p.name, searchQuery)),
    };
  }, [data?.offers, data?.products, isSearching, searchQuery]);

  const {
    activeCategoryId,
    registerSection,
    scrollToCategory,
  } = useCategoryScrollSync({
    categories: categoryRoots,
    enabled: !isSearching && categoryRoots.length > 0,
    topElementId: 'store-catalog-top',
  });

  const bindSection = useCallback((section) => (el) => {
    registerSection(section, el);
  }, [registerSection]);

  const storeSeo = useMemo(() => {
    const store = data?.store;
    if (!store || !id) return null;
    const locationParts = [store.region, store.subRegion].filter(Boolean).join(' · ');
    const fallbackDescription = locationParts
      ? `${store.name} — متجر في ${locationParts} على Win Gold | عالم التسوق في غزة.`
      : `${store.name} — متجر على Win Gold | عالم التسوق في غزة.`;
    return {
      title: brandTitle(store.name),
      description: truncateDescription(store.description || fallbackDescription),
      canonical: absoluteUrl(`/store/${id}`),
      robots: 'index, follow',
      image: toAbsoluteSeoImage(
        resolveStoreLogo(store, { width: 512 }) || resolveStoreCover(store, { width: 512 }),
      ),
      imageAlt: store.name,
    };
  }, [data?.store, id]);

  usePageSeo(storeSeo, Boolean(storeSeo));

  if (isLoading && !data) return <LightLoadingHint label="جاري تحميل المتجر..." />;

  const error = queryError?.response?.data?.message || (queryError && !data ? 'تعذّر التحميل' : '');
  if (error && !data?.store) return <ErrorState message={error || 'المتجر غير موجود'} onRetry={() => refetch()} />;
  if (!data?.store) return <ErrorState message="المتجر غير موجود" />;

  const { store, membershipStatus, isFollowingNetwork } = data;
  const coverSrc = resolveStoreCover(store, { width: 800 });
  const logoSrc = resolveStoreLogo(store, { width: 160 }) || storeLogoPlaceholder(store);
  const isMember = membershipStatus === 'member';
  const isPending = membershipStatus === 'pending';
  const isOwner = isAuth && user && String(store.owner?._id || store.owner) === String(user._id || user.id);
  const locationLabel = [store.region, store.subRegion].filter(Boolean).join(' · ');
  const replaceCount = replacementMode
    ? getReplacementDraftCount(replaceFor) + (replaceTick * 0)
    : 0;
  // replaceTick forces re-read of session draft after catalog changes
  void replaceTick;

  const replaceTotals = replacementMode
    ? computeReplacementTotals(replacedOrder, getReplacementDraft(replaceFor))
    : null;

  const onReplacementChange = () => setReplaceTick((n) => n + 1);

  return (
    <div className={`store-detail-page${replacementMode ? ' store-detail-page--replace' : ''}`} dir="rtl">
      {isFetching && data && (
        <p className="store-detail-fetching">جاري التحديث...</p>
      )}

      {replacementMode && (
        <div className="store-replace-banner">
          <strong>وضع استبدال المنتجات</strong>
          <p>اختر بدائل للمنتجات غير المتوفرة من هذا المتجر، ثم اضغط متابعة.</p>
        </div>
      )}

      {/* Full-width store header */}
      <header className="store-hero">
        <div className="store-hero__cover">
          {coverSrc && <img src={coverSrc} alt="" />}
          <div className="store-hero__cover-overlay" aria-hidden />
          <div className="store-hero__cover-actions">
            <button
              type="button"
              className="store-hero__icon-btn"
              onClick={() => navigate(-1)}
              aria-label="رجوع"
            >
              <ChevronRight size={20} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              className={`store-hero__icon-btn${searchOpen ? ' is-active' : ''}`}
              onClick={() => (searchOpen ? (setSearchOpen(false), setSearchQuery('')) : setSearchOpen(true))}
              aria-label={searchOpen ? 'إغلاق البحث' : 'بحث في المتجر'}
              aria-expanded={searchOpen}
            >
              {searchOpen ? <X size={18} strokeWidth={2.4} /> : <Search size={18} strokeWidth={2.4} />}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="store-hero__search">
            <Search size={16} className="store-hero__search-icon" aria-hidden />
            <input
              ref={searchInputRef}
              type="search"
              className="store-hero__search-input"
              placeholder="ابحث في هذا المتجر..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="store-hero__search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
              >
                <X size={14} />
              </button>
            )}
          </div>
        )}

        <div className="store-hero__panel">
          <div className="store-hero__top">
            <div className="store-hero__identity">
              <div className="store-hero__logo-wrap">
                <img src={logoSrc} alt="" className="store-hero__logo" />
                {isMember && <span className="store-hero__member-dot" title="عضو">✓</span>}
              </div>
              <div className="store-hero__meta">
                <div className="store-hero__title-row">
                  <h1 className="store-hero__name">{store.name}</h1>
                  {store.isVerifiedStore && <VerifiedBadge className="store-hero__verified" />}
                </div>
                <div className="store-hero__submeta">
                  {locationLabel && (
                    <p className="store-hero__location">
                      <MapPin size={12} strokeWidth={2.2} />
                      {locationLabel}
                    </p>
                  )}
                  <StarRating
                    targetType="store"
                    targetId={store._id}
                    ratingAvg={store.ratingAvg}
                    ratingCount={store.ratingCount}
                    compact
                    className="store-hero__rating"
                  />
                </div>
                {!isOwner && (
                  <div className="store-hero__follow-row">
                    <button
                      type="button"
                      className={`store-hero__follow${isFollowingNetwork ? ' store-hero__follow--active' : ''}`}
                      onClick={toggleStoreFollow}
                      disabled={followLoading}
                      aria-pressed={Boolean(isFollowingNetwork)}
                      aria-label={isFollowingNetwork ? 'إلغاء متابعة المتجر' : 'متابعة المتجر'}
                    >
                      {followLoading ? (
                        '...'
                      ) : isFollowingNetwork ? (
                        <>
                          <BellOff size={15} strokeWidth={2.2} aria-hidden />
                          إلغاء المتابعة
                        </>
                      ) : (
                        <>
                          <Bell size={15} strokeWidth={2.2} aria-hidden />
                          متابعة المتجر
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      className="store-hero__notes-btn"
                      onClick={() => setInfoOpen(true)}
                      aria-label="معلومات المتجر ورمز QR"
                      title="معلومات المتجر ورمز QR"
                    >
                      <Info size={15} strokeWidth={2.2} aria-hidden />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="store-hero__actions">
              {!isMember && (
                <button
                  type="button"
                  onClick={joinStore}
                  disabled={joining}
                  className={`store-hero__join${isPending ? ' store-hero__join--pending' : ''}`}
                >
                  {joining ? '...' : isPending ? 'قيد الانتظار' : 'انضم للمتجر'}
                </button>
              )}

              <div className="store-hero__contacts">
                <button type="button" className="store-hero__contact-btn" onClick={contact} title="محادثة" aria-label="محادثة">
                  <MessageCircle size={18} strokeWidth={2} />
                </button>
                {store.phone && (
                  <a href={`tel:${store.phone}`} className="store-hero__contact-btn" title="اتصال" aria-label="اتصال">
                    <Phone size={18} strokeWidth={2} />
                  </a>
                )}
                {(store.whatsapp || store.phone) && (
                  <button
                    type="button"
                    className="store-hero__contact-btn store-hero__contact-btn--wa"
                    onClick={openWhatsApp}
                    title="واتساب"
                    aria-label="واتساب"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                    </svg>
                  </button>
                )}
                {isOwner && (
                  <button
                    type="button"
                    className="store-hero__contact-btn"
                    onClick={() => navigate('/center')}
                    title="إعدادات المتجر"
                    aria-label="إعدادات المتجر"
                  >
                    ✎
                  </button>
                )}
              </div>
            </div>
          </div>

          {store.description && (
            <p className="store-hero__desc">{store.description}</p>
          )}
        </div>
      </header>

      <StoreInfoModal
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        store={store}
      />

      <div className="store-detail-page__inner" id="store-catalog-top">
        {!isSearching && categoryRoots.length > 0 && (
          <StoreCategoryChipsBar
            categories={categoryRoots}
            selectedId={activeCategoryId}
            onSelect={scrollToCategory}
            categoryImageMap={categoryImageMap}
            catalogSections={catalogSections}
            store={store}
            ariaLabel="تصنيفات المتجر"
          />
        )}

        {isSearching ? (
          <>
            <section className="store-detail-section">
              <div className="store-detail-section__head">
                <h2 className="store-detail-section__title">نتائج البحث</h2>
                <span className="store-detail-section__count">
                  {searchResults.offers.length + searchResults.products.length}
                </span>
              </div>
              <div className="store-detail-grid">
                {searchResults.offers.length === 0 && searchResults.products.length === 0 && (
                  <p className="store-detail-empty">لا نتائج مطابقة</p>
                )}
                {searchResults.offers.map((offer) => {
                  const pricing = getOfferPricing(offer);
                  const priceLabel = pricing?.displayNew
                    || (pricing?.finalPrice != null
                      ? formatPriceWithUnit(pricing.finalPrice, pricing.currency || offer.currency, pricing.priceUnit)
                      : pricing?.badge || null);
                  return (
                    <StoreCatalogCard
                      key={offer._id}
                      item={offer}
                      itemType="offer"
                      title={offer.title}
                      priceLabel={priceLabel}
                      imageSrc={resolveOfferImage(offer, { width: 400 })}
                      imageSrcSet={cloudinarySrcSet(offer?.image, [400, 800])}
                      detailPath={`/offer/${offer._id}`}
                      unavailable={offer.isActive === false}
                      replacementMode={replacementMode}
                      replaceOrderId={replaceFor || null}
                      onReplacementChange={onReplacementChange}
                      store={store}
                    />
                  );
                })}
                {searchResults.products.map((product) => (
                  <StoreCatalogCard
                    key={product._id}
                    item={product}
                    itemType="product"
                    title={product.name}
                    priceLabel={formatPriceWithUnit(product.price, product.currency, product.priceUnit)}
                    imageSrc={resolveProductImage(product, { width: 400 })}
                    imageSrcSet={cloudinarySrcSet(product?.image, [400, 800])}
                    detailPath={`/product/${product._id}`}
                    unavailable={product.isActive === false}
                    replacementMode={replacementMode}
                    replaceOrderId={replaceFor || null}
                    onReplacementChange={onReplacementChange}
                    store={store}
                  />
                ))}
              </div>
            </section>
          </>
        ) : (
          catalogSections.map((section) => (
            <section
              key={section.categoryId}
              className="store-detail-section store-detail-section--category"
              ref={bindSection(section)}
              id={`store-cat-${section.categoryId}`}
            >
              <div className="store-detail-section__head">
                <img
                  src={getStoreCategoryImage(section.categoryId, categoryImageMap, STORE_CATEGORY_FALLBACK_IMAGE)}
                  alt=""
                  className="store-detail-section__thumb"
                  loading="lazy"
                  decoding="async"
                />
                <h2 className="store-detail-section__title">{section.categoryName}</h2>
                <span className="store-detail-section__count">
                  {section.offers.length + section.products.length}
                </span>
              </div>
              <div className="store-detail-grid">
                {section.offers.map((offer) => {
                  const pricing = getOfferPricing(offer);
                  const priceLabel = pricing?.displayNew
                    || (pricing?.finalPrice != null
                      ? formatPriceWithUnit(pricing.finalPrice, pricing.currency || offer.currency, pricing.priceUnit)
                      : pricing?.badge || null);
                  return (
                    <StoreCatalogCard
                      key={offer._id}
                      item={offer}
                      itemType="offer"
                      title={offer.title}
                      priceLabel={priceLabel}
                      imageSrc={resolveOfferImage(offer, { width: 400 })}
                      imageSrcSet={cloudinarySrcSet(offer?.image, [400, 800])}
                      detailPath={`/offer/${offer._id}`}
                      unavailable={offer.isActive === false}
                      replacementMode={replacementMode}
                      replaceOrderId={replaceFor || null}
                      onReplacementChange={onReplacementChange}
                      store={store}
                    />
                  );
                })}
                {section.products.map((product) => (
                  <StoreCatalogCard
                    key={product._id}
                    item={product}
                    itemType="product"
                    title={product.name}
                    priceLabel={formatPriceWithUnit(product.price, product.currency, product.priceUnit)}
                    imageSrc={resolveProductImage(product, { width: 400 })}
                    imageSrcSet={cloudinarySrcSet(product?.image, [400, 800])}
                    detailPath={`/product/${product._id}`}
                    unavailable={product.isActive === false}
                    replacementMode={replacementMode}
                    replaceOrderId={replaceFor || null}
                    onReplacementChange={onReplacementChange}
                    store={store}
                  />
                ))}
              </div>
            </section>
          ))
        )}

        {!isSearching && catalogSections.length === 0 && (
          <p className="store-detail-empty">لا عروض أو عناصر حالياً</p>
        )}
      </div>

      {replacementMode && (
        <div className="store-replace-bar">
          <div className="store-replace-bar__balance">
            <span className="store-replace-bar__count">
              {replaceCount > 0 ? `${replaceCount} بديل مختار` : 'لم تختر بدائل بعد'}
            </span>
            {replaceTotals && (
              <span className="store-replace-bar__amounts">
                {replaceTotals.electronicUnderBudget ? (
                  <>
                    <span className="store-replace-bar__label store-replace-bar__label--warning">
                      {ELECTRONIC_UNDER_BUDGET_MESSAGE}
                    </span>
                  </>
                ) : replaceTotals.additionalNeeded > 0 ? (
                  <>
                    <span className="store-replace-bar__label">مبلغ إضافي مطلوب</span>
                    <strong className="store-replace-bar__extra">
                      {formatPrice(replaceTotals.additionalNeeded)}
                    </strong>
                  </>
                ) : (
                  <>
                    <span className="store-replace-bar__label">المتبقي من الرصيد</span>
                    <strong>{formatPrice(replaceTotals.remainingAmount)}</strong>
                    <span className="store-replace-bar__of">
                      من {formatPrice(replaceTotals.availableAmount)}
                    </span>
                  </>
                )}
              </span>
            )}
          </div>
          <button
            type="button"
            className="store-replace-bar__btn"
            disabled={replaceCount === 0 || Boolean(replaceTotals?.electronicUnderBudget)}
            onClick={() => navigate(`/orders/${replaceFor}/replace`)}
          >
            متابعة الاستبدال
          </button>
        </div>
      )}
    </div>
  );
};

export default StoreDetail;
