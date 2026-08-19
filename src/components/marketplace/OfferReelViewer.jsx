import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  X, Bookmark, MessageCircle, ArrowUpRight, Eye,
  ImageOff, ChevronUp, Info,
} from 'lucide-react';
import { toggleSaved } from '../../utils/activity';
import { resolveSavedItemType, savedItemKey } from '../../utils/savedItems';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { logActivity } from '../../utils/activity';
import { recordOfferView, recordOfferShare } from '../../utils/offerAnalytics';
import { getOfferBadge } from '../OfferPriceDisplay';
import OfferPriceDisplay from '../OfferPriceDisplay';
import VerifiedBadge from './VerifiedBadge';
import QuickPurchaseControl from '../purchase/QuickPurchaseControl';
import CategoryTransitionScreen from './CategoryTransitionScreen';
import { resolveOfferImage, resolveProductImage, resolveStoreLogo, storeLogoPlaceholder } from '../../utils/mediaUrl';
import { formatPriceWithUnit } from '../../utils/currency';
import { getCategoryColors } from '../../utils/categoryColors';
import SwipeTutorial from './SwipeTutorial';

const RESUME_STORAGE_KEY = 'offerReelViewerResume';

let resumeRoot = null;
let resumeContainer = null;

function clearResumeState() {
  try {
    sessionStorage.removeItem(RESUME_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

function saveResumeState(state) {
  try {
    sessionStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

function readResumeState() {
  try {
    const raw = sessionStorage.getItem(RESUME_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function dismissResumedViewer() {
  clearResumeState();
  resumeRoot?.unmount();
  resumeRoot = null;
  resumeContainer?.remove();
  resumeContainer = null;
}

function getStoreLogoSrc(store) {
  return resolveStoreLogo(store, { width: 80 }) || storeLogoPlaceholder(store);
}

function isProductItem(item) {
  return item?.__itemType === 'product';
}

function isCategoryItem(item) {
  return item?.__itemType === 'category';
}

function getItemTitle(item) {
  if (isCategoryItem(item)) return item.__categoryName;
  return isProductItem(item) ? item.name : item.title;
}

function getItemImage(item) {
  if (isCategoryItem(item)) return null;
  if (isProductItem(item)) return resolveProductImage(item, { width: 800 });
  return resolveOfferImage(item, { width: 800 });
}

function getCategoryKey(item) {
  return String(item?.__categoryId || item?.__categoryName || '');
}

function mapSourceIndexToViewable(sourceIndex, offers, boundaries, viewableToSourceIndex) {
  if (sourceIndex < 0 || sourceIndex >= offers.length) return 0;

  let resolved = sourceIndex;
  const item = offers[resolved];
  if (item && isCategoryItem(item)) {
    const boundary = boundaries.find(
      (b) => b.hasIntroSlide && b.startIndex === resolved,
    );
    resolved = boundary?.offersStart ?? resolved + 1;
  }

  const viewableIndex = viewableToSourceIndex.indexOf(resolved);
  return viewableIndex >= 0 ? viewableIndex : 0;
}

function ViewerBackdrop({ src }) {
  return (
    <div
      className={`offer-reel-viewer__backdrop${src ? '' : ' offer-reel-viewer__backdrop--empty'}`}
      aria-hidden
    >
      {src && <img src={src} alt="" className="offer-reel-viewer__backdrop-img" />}
      <div className="offer-reel-viewer__backdrop-shade" />
    </div>
  );
}

function OfferSlideImage({ src, alt, isActive }) {
  if (!src) {
    return (
      <div className="offer-reel-slide__placeholder">
        <ImageOff size={48} />
      </div>
    );
  }

  return (
    <>
      <img
        src={src}
        alt=""
        aria-hidden
        className="offer-reel-slide__bg-blur"
        loading={isActive ? 'eager' : 'lazy'}
        decoding="async"
      />
      <div className="offer-reel-slide__bg-darken" aria-hidden />
      <img
        src={src}
        alt={alt}
        className="offer-reel-slide__image"
        loading={isActive ? 'eager' : 'lazy'}
        decoding="async"
      />
    </>
  );
}

function formatCount(n) {
  const v = Number(n) || 0;
  if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}K`;
  return String(v);
}

function ActionBtn({ icon: Icon, label, onClick, active, fill, busy, variant = 'default' }) {
  const variantClass = variant === 'saved'
    ? 'offer-reel-actions__btn--saved'
    : (active ? 'offer-reel-actions__btn--active' : '');

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={`offer-reel-actions__btn ${variantClass}`.trim()}
      aria-label={label}
    >
      <span className="offer-reel-actions__icon-wrap">
        <Icon size={24} fill={fill ? 'currentColor' : 'none'} />
      </span>
      <span>{label}</span>
    </button>
  );
}

function DescriptionBlock({ text }) {
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);
  const textRef = useRef(null);

  useEffect(() => {
    setExpanded(false);
  }, [text]);

  useEffect(() => {
    const el = textRef.current;
    if (!el || !text) {
      setCanExpand(false);
      return undefined;
    }

    const measure = () => {
      setCanExpand(el.scrollHeight > el.clientHeight + 1 || text.length > 72);
    };

    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [text]);

  if (!text) return null;

  return (
    <div className={`offer-reel-slide__desc-wrap ${expanded ? 'offer-reel-slide__desc-wrap--expanded' : ''}`}>
      <p
        ref={textRef}
        className={`offer-reel-slide__desc ${expanded ? 'offer-reel-slide__desc--expanded' : 'offer-reel-slide__desc--clamped'}`}
      >
        {text}
      </p>
      {canExpand && (
        <button
          type="button"
          className="offer-reel-slide__desc-toggle"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
        >
          {expanded ? 'إخفاء التفاصيل' : 'اقرأ المزيد'}
        </button>
      )}
    </div>
  );
}

function ViewerTopbar({ item, onClose, onStoreClick }) {
  const store = item?.store;
  const storeId = store?._id;

  return (
    <header className="offer-reel-viewer__topbar">
      <button
        type="button"
        onClick={onClose}
        className="offer-reel-viewer__close"
        aria-label="إغلاق"
      >
        <X size={24} />
      </button>
      <div className="offer-reel-viewer__topbar-info">
        <button
          type="button"
          className="offer-reel-viewer__store-link"
          onClick={() => storeId && onStoreClick?.(storeId)}
          disabled={!storeId}
          aria-label={store?.name ? `زيارة متجر ${store.name}` : 'زيارة المتجر'}
        >
          <span className="offer-reel-viewer__topbar-row">
            <img
              src={getStoreLogoSrc(store)}
              alt=""
              className="offer-reel-slide__store-logo"
            />
            <span className="offer-reel-slide__store-text">
              <span className="offer-reel-slide__store-name">{store?.name || 'متجر'}</span>
              {store?.isVerifiedStore && <VerifiedBadge className="mt-0.5" />}
            </span>
          </span>
        </button>
        <h2 className="offer-reel-slide__offer-title">{getItemTitle(item)}</h2>
      </div>
    </header>
  );
}

function ReelSlideContent({
  item,
  isActive,
  onShare,
  onChat,
  onDetails,
  viewCount,
  savedKeys,
  onToggleSaved,
}) {
  const [savedBusy, setSavedBusy] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);

  const isProduct = isProductItem(item);
  const store = item?.store;
  const title = getItemTitle(item);
  const itemKey = savedItemKey(resolveSavedItemType(item), item._id);
  const isSaved = savedKeys?.has?.(itemKey) ?? false;
  const displayViews = viewCount ?? item?.views ?? 0;
  const categoryColors = getCategoryColors(item.__categoryName, item.__categoryId);
  const accentStyle = {
    '--reel-accent': categoryColors.accent,
    '--reel-accent-soft': categoryColors.bg,
    '--reel-accent-text': categoryColors.text,
  };

  const handleSave = async () => {
    if (savedBusy) return;
    setSavedBusy(true);
    try {
      if (onToggleSaved) {
        await onToggleSaved(item);
      } else {
        const itemType = resolveSavedItemType(item);
        await toggleSaved(itemType === 'product' ? 'Product' : 'Offer', item._id);
      }
    } finally {
      setSavedBusy(false);
    }
  };

  const handleChat = async () => {
    if (chatBusy) return;
    setChatBusy(true);
    try {
      await onChat?.(item);
    } finally {
      setChatBusy(false);
    }
  };

  const handleShare = async () => {
    if (shareBusy) return;
    setShareBusy(true);
    const path = isProduct ? `/product/${item._id}` : `/offer/${item._id}`;
    const url = `${window.location.origin}${path}`;
    const text = `${title} — ${store?.name || (isProduct ? 'منتج' : 'عرض مميز')}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      }
      if (!isProduct) await onShare?.(item._id);
    } catch {
      /* user cancelled share */
    } finally {
      setShareBusy(false);
    }
  };

  const reelItemType = isProduct ? 'product' : 'offer';

  return (
    <section
      className="offer-reel-slide"
      data-reel-item-id={item._id}
      aria-hidden={!isActive}
      style={accentStyle}
    >
      <div className="offer-reel-slide__media">
        <OfferSlideImage
          src={isProduct ? resolveProductImage(item, { width: 800 }) : resolveOfferImage(item, { width: 800 })}
          alt={title}
          isActive={isActive}
        />
      </div>

      <div className="offer-reel-slide__content">
        <div className="offer-reel-slide__meta">
          {!isProduct && (
            <span className="offer-reel-slide__discount-badge">{getOfferBadge(item)}</span>
          )}
          {isProduct ? (
            <span className="offer-reel-slide__new-price">{formatPriceWithUnit(item.price, item.currency, item.priceUnit)}</span>
          ) : (
            <OfferPriceDisplay
              offer={item}
              oldClassName="offer-reel-slide__old-price"
              newClassName="offer-reel-slide__new-price"
              badgeClassName="hidden"
            />
          )}
          {item.description && (
            <DescriptionBlock text={item.description} />
          )}
        </div>

        <div className="offer-reel-slide__purchase" onClick={(e) => e.stopPropagation()}>
          <QuickPurchaseControl item={item} itemType={reelItemType} store={item.store} />
        </div>
      </div>

      <aside className="offer-reel-actions" aria-label={isProduct ? 'إجراءات المنتج' : 'إجراءات العرض'}>
        <ActionBtn
          icon={Bookmark}
          label="حفظ"
          active={isSaved}
          onClick={handleSave}
          busy={savedBusy}
          fill={isSaved}
          variant={isSaved ? 'saved' : 'default'}
        />
        <ActionBtn icon={MessageCircle} label="محادثة" onClick={handleChat} busy={chatBusy} />
        <ActionBtn icon={ArrowUpRight} label="مشاركة" onClick={handleShare} busy={shareBusy} />
        <ActionBtn
          icon={Info}
          label="التفاصيل"
          onClick={() => onDetails?.(item)}
        />
        <div className="offer-reel-actions__stat" aria-label={`${displayViews} مشاهدة`}>
          <span className="offer-reel-actions__icon-wrap">
            <Eye size={24} />
          </span>
          <span>{formatCount(displayViews)}</span>
        </div>
      </aside>
    </section>
  );
}

export default function OfferReelViewer({
  offers = [],
  boundaries = [],
  initialIndex = 0,
  multiCategory = false,
  onClose,
  savedKeys = new Set(),
  onToggleSaved,
  favoriteIds: legacyFavoriteIds,
  onToggleFavorite: legacyOnToggleFavorite,
}) {
  const { viewableOffers, viewableToSourceIndex } = useMemo(() => {
    const viewable = [];
    const viewableToSourceIndex = [];
    offers.forEach((item, sourceIndex) => {
      if (isCategoryItem(item)) return;
      viewable.push(item);
      viewableToSourceIndex.push(sourceIndex);
    });
    return { viewableOffers: viewable, viewableToSourceIndex };
  }, [offers]);

  const resolvedInitialViewableIndex = useMemo(
    () => mapSourceIndexToViewable(initialIndex, offers, boundaries, viewableToSourceIndex),
    [initialIndex, offers, boundaries, viewableToSourceIndex],
  );

  const effectiveSavedKeys = savedKeys?.size != null
    ? savedKeys
    : new Set((legacyFavoriteIds || []).map((id) => savedItemKey('offer', id)));
  const effectiveToggleSaved = onToggleSaved || legacyOnToggleFavorite;
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(resolvedInitialViewableIndex);
  const activeIndexRef = useRef(resolvedInitialViewableIndex);
  const [viewCounts, setViewCounts] = useState({});
  const [showTutorial, setShowTutorial] = useState(true);
  const viewedRef = useRef(new Set());
  const historyPushedRef = useRef(false);
  const closingRef = useRef(false);
  const scrollLockYRef = useRef(0);
  const prevActiveIndexRef = useRef(resolvedInitialViewableIndex);
  const welcomedCategoriesRef = useRef(new Set());
  const autoNavRef = useRef(false);
  const transitionLockRef = useRef(false);
  const pendingRevealIndexRef = useRef(null);
  const viewerMountedRef = useRef(true);
  const [transitionCategory, setTransitionCategory] = useState(null);
  const [isCategoryTransitioning, setIsCategoryTransitioning] = useState(false);

  const activeItem = viewableOffers[activeIndex];
  const backdropSrc = activeItem ? getItemImage(activeItem) : null;

  const preloadRange = useCallback((index) => {
    [index - 1, index, index + 1]
      .filter((i) => i >= 0 && i < viewableOffers.length)
      .forEach((i) => {
        const img = getItemImage(viewableOffers[i]);
        if (img) {
          const el = new Image();
          el.src = img;
        }
      });
  }, [viewableOffers]);

  const getSlideElement = useCallback((index) => {
    const el = containerRef.current;
    const item = viewableOffers[index];
    if (!el || !item) return null;
    return el.querySelector(`[data-reel-item-id="${item._id}"]`);
  }, [viewableOffers]);

  const snapToViewableIndex = useCallback((index) => {
    const el = containerRef.current;
    const slide = getSlideElement(index);
    if (slide) el.scrollTop = slide.offsetTop;
  }, [getSlideElement]);

  const setActiveIndexImmediate = useCallback((index) => {
    activeIndexRef.current = index;
    setActiveIndex(index);
    prevActiveIndexRef.current = index;
  }, []);

  const resolveCategoryStartIndex = useCallback((revealIndex) => {
    const revealItem = viewableOffers[revealIndex];
    if (!revealItem) return revealIndex;
    const categoryKey = getCategoryKey(revealItem);
    if (!categoryKey) return revealIndex;
    const firstIndex = viewableOffers.findIndex((item) => getCategoryKey(item) === categoryKey);
    return firstIndex >= 0 ? firstIndex : revealIndex;
  }, [viewableOffers]);

  const ensureAtomicCategoryJump = useCallback(async (index) => {
    const el = containerRef.current;
    const slide = getSlideElement(index);
    if (!el || !slide) return false;

    const previousSnapType = el.style.scrollSnapType;
    const previousBehavior = el.style.scrollBehavior;
    el.style.scrollSnapType = 'none';
    el.style.scrollBehavior = 'auto';

    const alignToTarget = () => {
      el.scrollTop = slide.offsetTop;
    };

    try {
      setActiveIndexImmediate(index);
      preloadRange(index);
      alignToTarget();

      for (let attempt = 0; attempt < 4; attempt += 1) {
        await new Promise((resolve) => window.requestAnimationFrame(resolve));
        alignToTarget();
      }

      return Math.abs(el.scrollTop - slide.offsetTop) <= 2;
    } finally {
      el.style.scrollSnapType = previousSnapType;
      el.style.scrollBehavior = previousBehavior;
    }
  }, [getSlideElement, preloadRange, setActiveIndexImmediate]);

  const releaseTransition = useCallback(() => {
    transitionLockRef.current = false;
    pendingRevealIndexRef.current = null;
    autoNavRef.current = false;
    setIsCategoryTransitioning(false);
  }, []);

  const beginCategoryWelcome = useCallback((revealIndex, item) => {
    if (!multiCategory || !item || revealIndex == null) return false;

    const categoryKey = getCategoryKey(item);
    if (!categoryKey || welcomedCategoriesRef.current.has(categoryKey)) return false;

    welcomedCategoriesRef.current.add(categoryKey);
    transitionLockRef.current = true;
    pendingRevealIndexRef.current = revealIndex;
    setIsCategoryTransitioning(true);
    setTransitionCategory({
      name: item.__categoryName,
      id: item.__categoryId,
      icon: item.__categoryIcon,
    });
    return true;
  }, [multiCategory]);

  const handleTransitionDismiss = useCallback(() => {
    if (autoNavRef.current || !viewerMountedRef.current) return;
    autoNavRef.current = true;

    const revealIndex = pendingRevealIndexRef.current;
    if (revealIndex == null || revealIndex >= viewableOffers.length) {
      setTransitionCategory(null);
      releaseTransition();
      return;
    }

    const targetIndex = resolveCategoryStartIndex(revealIndex);
    pendingRevealIndexRef.current = targetIndex;

    ensureAtomicCategoryJump(targetIndex).then(() => {
      if (!viewerMountedRef.current) return;
      setTransitionCategory(null);
      releaseTransition();
    });
  }, [viewableOffers.length, resolveCategoryStartIndex, ensureAtomicCategoryJump, releaseTransition]);

  const closeViewer = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    onClose?.();
  }, [onClose]);

  const resolveOwnerAndOpenChat = useCallback(async (item) => {
    const isProduct = isProductItem(item);
    let ownerId = item?.store?.owner?._id || item?.store?.owner;

    if (!ownerId) {
      const endpoint = isProduct ? `/products/${item._id}` : `/offers/${item._id}`;
      const { data } = await api.get(endpoint);
      const payload = isProduct ? data?.product : data?.offer;
      ownerId = payload?.store?.owner?._id || payload?.store?.owner;
    }

    if (!ownerId) return;

    localStorage.setItem('chatContext', JSON.stringify({
      recipientId: ownerId,
      context: {
        itemId: item._id,
        itemType: isProduct ? 'Product' : 'Offer',
        itemName: getItemTitle(item),
        itemImage: getItemImage(item) || '',
        itemUrl: isProduct ? `/product/${item._id}` : `/offer/${item._id}`,
      },
    }));

    closeViewer();
    navigate('/chat');
  }, [navigate, closeViewer]);

  const handleCloseClick = useCallback(() => {
    clearResumeState();
    if (historyPushedRef.current) {
      window.history.back();
    } else {
      closeViewer();
    }
  }, [closeViewer]);

  const getSourceIndexForViewable = useCallback((viewableIndex) => (
    viewableToSourceIndex[viewableIndex] ?? viewableIndex
  ), [viewableToSourceIndex]);

  const handleStoreClick = useCallback((storeId) => {
    saveResumeState({
      offers,
      boundaries,
      initialIndex: getSourceIndexForViewable(activeIndex),
      multiCategory,
    });
    navigate(`/stores/${storeId}`);
  }, [navigate, offers, boundaries, activeIndex, multiCategory, getSourceIndexForViewable]);

  const handleOpenDetails = useCallback((item) => {
    if (!item?._id || isCategoryItem(item)) return;
    saveResumeState({
      offers,
      boundaries,
      initialIndex: getSourceIndexForViewable(activeIndex),
      multiCategory,
    });
    const path = isProductItem(item) ? `/product/${item._id}` : `/offer/${item._id}`;
    navigate(path);
  }, [navigate, offers, boundaries, activeIndex, multiCategory, getSourceIndexForViewable]);

  useEffect(() => {
    if (!resumeContainer) {
      clearResumeState();
    }
  }, []);

  useEffect(() => {
    viewerMountedRef.current = true;
    return () => {
      viewerMountedRef.current = false;
      transitionLockRef.current = false;
      pendingRevealIndexRef.current = null;
      setTransitionCategory(null);
      setIsCategoryTransitioning(false);
    };
  }, []);

  useEffect(() => {
    scrollLockYRef.current = window.scrollY;
    document.body.classList.add('offer-viewer-open');
    document.body.style.top = `-${scrollLockYRef.current}px`;
    if (!window.history.state?.offerViewer) {
      window.history.pushState({ offerViewer: true }, '');
    }
    historyPushedRef.current = true;

    const onPopState = () => {
      historyPushedRef.current = false;
      closeViewer();
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      document.body.classList.remove('offer-viewer-open');
      document.body.style.top = '';
      window.scrollTo(0, scrollLockYRef.current);
    };
  }, [closeViewer]);

  useEffect(() => {
    setActiveIndexImmediate(resolvedInitialViewableIndex);
  }, [resolvedInitialViewableIndex, setActiveIndexImmediate]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !viewableOffers.length) return;

    const item = viewableOffers[resolvedInitialViewableIndex];
    const slide = item
      ? el.querySelector(`[data-reel-item-id="${item._id}"]`)
      : null;
    if (slide) {
      el.scrollTop = slide.offsetTop;
    }
    preloadRange(resolvedInitialViewableIndex);
  }, [resolvedInitialViewableIndex, viewableOffers, preloadRange]);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onScroll = () => {
      if (transitionLockRef.current) return;

      const slides = el.querySelectorAll('.offer-reel-slide');
      const scrollTop = el.scrollTop;
      let best = 0;
      let bestDist = Infinity;

      slides.forEach((slide, i) => {
        const dist = Math.abs(slide.offsetTop - scrollTop);
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      });

      if (best === activeIndex) return;

      const nextItem = viewableOffers[best];
      const currentItem = viewableOffers[activeIndex];

      if (
        multiCategory
        && best > activeIndex
        && nextItem
        && currentItem
      ) {
        const nextKey = getCategoryKey(nextItem);
        const currentKey = getCategoryKey(currentItem);
        if (
          nextKey
          && nextKey !== currentKey
          && beginCategoryWelcome(best, nextItem)
        ) {
          snapToViewableIndex(activeIndex);
          return;
        }
      }

      setActiveIndex(best);
      preloadRange(best);
      prevActiveIndexRef.current = best;
    };

    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [
    activeIndex,
    preloadRange,
    multiCategory,
    viewableOffers,
    beginCategoryWelcome,
    snapToViewableIndex,
  ]);

  useEffect(() => {
    const item = viewableOffers[activeIndex];
    if (!item || isProductItem(item) || isCategoryItem(item)) return;

    const id = String(item._id);
    if (viewedRef.current.has(id)) return;

    const timer = setTimeout(async () => {
      const result = await recordOfferView(item._id);
      viewedRef.current.add(id);
      if (result?.views != null) {
        setViewCounts((prev) => ({ ...prev, [id]: result.views }));
      }
      logActivity('open_offer', {
        targetType: 'Offer',
        targetId: item._id,
        meta: {
          category: item.store?.category,
          region: item.store?.region,
        },
      });
    }, 1200);

    return () => clearTimeout(timer);
  }, [activeIndex, viewableOffers]);

  useEffect(() => {
    if (!isCategoryTransitioning && !transitionCategory) return undefined;

    const el = containerRef.current;
    if (!el) return undefined;

    const lockScroll = () => {
      const lockedIndex = autoNavRef.current && pendingRevealIndexRef.current != null
        ? pendingRevealIndexRef.current
        : activeIndexRef.current;
      const slide = getSlideElement(lockedIndex);
      if (!slide) return;
      if (Math.abs(el.scrollTop - slide.offsetTop) > 2) {
        el.scrollTop = slide.offsetTop;
      }
    };

    lockScroll();
    el.addEventListener('scroll', lockScroll, { passive: true });
    return () => el.removeEventListener('scroll', lockScroll);
  }, [isCategoryTransitioning, transitionCategory, viewableOffers, getSlideElement]);

  useEffect(() => {
    if (!multiCategory) {
      releaseTransition();
      setTransitionCategory(null);
    }
  }, [multiCategory, releaseTransition]);

  const handleShare = (offerId) => recordOfferShare(offerId);

  const renderSlide = (item, i) => (
    <ReelSlideContent
      key={`${item.__itemType}-${item._id}`}
      item={item}
      isActive={i === activeIndex && !isCategoryTransitioning}
      onShare={handleShare}
      onChat={resolveOwnerAndOpenChat}
      onDetails={handleOpenDetails}
      viewCount={viewCounts[String(item._id)] ?? item.views}
      savedKeys={effectiveSavedKeys}
      onToggleSaved={effectiveToggleSaved}
    />
  );

  return createPortal(
    <div className="offer-reel-viewer" role="dialog" aria-modal="true" aria-label="عارض العروض">
      <ViewerBackdrop src={backdropSrc} />

      {activeItem && !isCategoryTransitioning && (
        <ViewerTopbar
          item={activeItem}
          onClose={handleCloseClick}
          onStoreClick={handleStoreClick}
        />
      )}

      {isCategoryTransitioning && (
        <header className="offer-reel-viewer__topbar offer-reel-viewer__topbar--category-only">
          <button
            type="button"
            onClick={handleCloseClick}
            className="offer-reel-viewer__close"
            aria-label="إغلاق"
          >
            <X size={24} />
          </button>
        </header>
      )}

      {showTutorial && <SwipeTutorial onComplete={() => setShowTutorial(false)} />}

      {multiCategory && (
        <CategoryTransitionScreen
          category={transitionCategory}
          visible={!!transitionCategory}
          onDismiss={handleTransitionDismiss}
        />
      )}

      <div ref={containerRef} className="offer-reel-viewer__scroll">
        {viewableOffers.map(renderSlide)}
      </div>

      {viewableOffers.length > 1 && activeIndex < viewableOffers.length - 1 && !showTutorial && !isCategoryTransitioning && (
        <div className="offer-reel-viewer__hint" aria-hidden>
          <ChevronUp size={18} />
        </div>
      )}
    </div>,
    document.body
  );
}

function tryResumeViewer() {
  if (document.body.classList.contains('offer-viewer-open')) return;
  if (window.location.pathname.match(/^\/stores?\//)) return;

  const state = readResumeState();
  if (!state?.offers?.length) return;

  dismissResumedViewer();
  resumeContainer = document.createElement('div');
  resumeContainer.id = 'offer-reel-viewer-resume-host';
  document.body.appendChild(resumeContainer);
  resumeRoot = createRoot(resumeContainer);
  resumeRoot.render(
    <OfferReelViewer
      offers={state.offers}
      boundaries={state.boundaries ?? []}
      initialIndex={state.initialIndex ?? 0}
      multiCategory={!!state.multiCategory}
      onClose={dismissResumedViewer}
    />
  );
}

if (typeof window !== 'undefined' && !window.__offerReelResumeInit) {
  window.__offerReelResumeInit = true;
  window.addEventListener('popstate', () => {
    window.setTimeout(tryResumeViewer, 0);
  });
}
