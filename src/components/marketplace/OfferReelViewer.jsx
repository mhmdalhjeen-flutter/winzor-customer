import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  X, Bookmark, MessageCircle, ArrowUpRight, Eye,
  ImageOff, ChevronUp, Info, Sparkles,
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
import CategoryTransitionScreen, { buildWelcomeMessage } from './CategoryTransitionScreen';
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

function CategoryIntroSlide({ item, isActive }) {
  const categoryColors = getCategoryColors(item.__categoryName, item.__categoryId);
  const welcome = buildWelcomeMessage(item.__categoryName);
  const accentStyle = {
    '--reel-accent': categoryColors.accent,
    '--reel-accent-soft': categoryColors.bg,
    '--reel-accent-text': categoryColors.text,
    '--cat-bg': categoryColors.bg,
    '--cat-text': categoryColors.text,
    '--cat-border': categoryColors.border,
    '--cat-accent': categoryColors.accent,
  };

  return (
    <section
      className="offer-reel-slide offer-reel-slide--category"
      data-reel-item-id={item._id}
      aria-hidden={!isActive}
      style={accentStyle}
    >
      <div className="offer-reel-slide__media offer-reel-slide__media--category">
        <div className="offer-reel-slide__bg-darken offer-reel-slide__bg-darken--category" aria-hidden />
        <div className="offer-reel-category-intro">
          {item.__categoryIcon ? (
            <img
              src={item.__categoryIcon}
              alt=""
              className="offer-reel-category-intro__icon offer-reel-category-intro__icon-img"
            />
          ) : (
            <span className="offer-reel-category-intro__icon" aria-hidden>
              <Sparkles size={40} strokeWidth={2.2} />
            </span>
          )}
          <p className="offer-reel-category-intro__eyebrow">انتقال إلى قسم جديد</p>
          <h2 className="offer-reel-category-intro__title">{welcome}</h2>
          {item.__categoryName && (
            <p className="offer-reel-category-intro__subtitle">{item.__categoryName}</p>
          )}
        </div>
      </div>
    </section>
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

  // Reuse the same purchase-mode controls as product/offer detail pages.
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
          <QuickPurchaseControl item={item} itemType={reelItemType} />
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

function ReelSlide({ hideIntroContent, ...props }) {
  if (isCategoryItem(props.item)) {
    if (hideIntroContent) {
      return (
        <section
          className="offer-reel-slide offer-reel-slide--category offer-reel-slide--transition-checkpoint"
          data-reel-item-id={props.item._id}
          aria-hidden
        />
      );
    }
    return <CategoryIntroSlide item={props.item} isActive={props.isActive} />;
  }
  return <ReelSlideContent {...props} />;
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
  const effectiveSavedKeys = savedKeys?.size != null
    ? savedKeys
    : new Set((legacyFavoriteIds || []).map((id) => savedItemKey('offer', id)));
  const effectiveToggleSaved = onToggleSaved || legacyOnToggleFavorite;
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [viewCounts, setViewCounts] = useState({});
  const [showTutorial, setShowTutorial] = useState(true);
  const viewedRef = useRef(new Set());
  const historyPushedRef = useRef(false);
  const closingRef = useRef(false);
  const scrollLockYRef = useRef(0);
  const prevActiveIndexRef = useRef(initialIndex);
  const introTriggeredRef = useRef(new Set());
  const autoNavRef = useRef(false);
  const transitionLockRef = useRef(false);
  const transitionTargetRef = useRef(null);
  const transitionIntroIndexRef = useRef(null);
  const transitionScrollRafRef = useRef(null);
  const viewerMountedRef = useRef(true);
  const initialIntroHandledRef = useRef(false);
  const [transitionCategory, setTransitionCategory] = useState(null);
  const [transitionIntroIndex, setTransitionIntroIndex] = useState(null);

  const activeItem = offers[activeIndex];
  const backdropSrc = activeItem ? getItemImage(activeItem) : null;

  const preloadRange = useCallback((index) => {
    [index - 1, index, index + 1]
      .filter((i) => i >= 0 && i < offers.length)
      .forEach((i) => {
        const img = getItemImage(offers[i]);
        if (img) {
          const el = new Image();
          el.src = img;
        }
      });
  }, [offers]);

  const getBoundaryTargetIndex = useCallback((introIndex) => {
    const boundary = boundaries.find(
      (b) => b.hasIntroSlide && b.startIndex === introIndex,
    );
    if (boundary != null && boundary.offersStart < offers.length) {
      return boundary.offersStart;
    }
    const fallback = introIndex + 1;
    return fallback < offers.length ? fallback : null;
  }, [boundaries, offers.length]);

  const releaseTransition = useCallback(() => {
    if (transitionScrollRafRef.current != null) {
      cancelAnimationFrame(transitionScrollRafRef.current);
      transitionScrollRafRef.current = null;
    }
    transitionLockRef.current = false;
    transitionTargetRef.current = null;
    transitionIntroIndexRef.current = null;
    autoNavRef.current = false;
    setTransitionIntroIndex(null);
  }, []);

  const beginCategoryTransition = useCallback((introIndex, item) => {
    if (!multiCategory || !item || !isCategoryItem(item)) return false;

    const key = String(item._id);
    if (introTriggeredRef.current.has(key)) return false;

    const targetIndex = getBoundaryTargetIndex(introIndex);
    if (targetIndex == null) return false;

    introTriggeredRef.current.add(key);
    transitionLockRef.current = true;
    transitionIntroIndexRef.current = introIndex;
    transitionTargetRef.current = targetIndex;
    setTransitionIntroIndex(introIndex);
    setTransitionCategory({
      name: item.__categoryName,
      id: item.__categoryId,
      icon: item.__categoryIcon,
    });
    return true;
  }, [multiCategory, getBoundaryTargetIndex]);

  const scrollToIndex = useCallback((index, behavior = 'smooth') => {
    const el = containerRef.current;
    if (!el || index < 0 || index >= offers.length) return false;

    const slide = el.querySelector(`[data-reel-item-id="${offers[index]?._id}"]`);
    if (!slide) return false;

    el.scrollTo({ top: slide.offsetTop, behavior });
    setActiveIndex(index);
    preloadRange(index);
    return true;
  }, [offers, preloadRange]);

  const handleTransitionDismiss = useCallback(() => {
    if (autoNavRef.current || !viewerMountedRef.current) return;
    autoNavRef.current = true;

    const targetIndex = transitionTargetRef.current;
    setTransitionCategory(null);

    if (targetIndex == null || targetIndex >= offers.length) {
      releaseTransition();
      return;
    }

    const el = containerRef.current;
    const slide = el?.querySelector(`[data-reel-item-id="${offers[targetIndex]?._id}"]`);
    if (!el || !slide) {
      releaseTransition();
      return;
    }

    transitionLockRef.current = true;
    el.scrollTo({ top: slide.offsetTop, behavior: 'smooth' });
    setActiveIndex(targetIndex);
    preloadRange(targetIndex);
    prevActiveIndexRef.current = targetIndex;

    let attempts = 0;
    const maxAttempts = 90;

    const waitForScrollEnd = () => {
      if (!viewerMountedRef.current) return;

      attempts += 1;
      const settled = Math.abs(el.scrollTop - slide.offsetTop) <= 2;
      if (settled || attempts >= maxAttempts) {
        transitionScrollRafRef.current = null;
        releaseTransition();
        return;
      }

      transitionScrollRafRef.current = requestAnimationFrame(waitForScrollEnd);
    };

    transitionScrollRafRef.current = requestAnimationFrame(waitForScrollEnd);
  }, [offers, preloadRange, releaseTransition]);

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

  const handleStoreClick = useCallback((storeId) => {
    saveResumeState({
      offers,
      boundaries,
      initialIndex: activeIndex,
      multiCategory,
    });
    navigate(`/stores/${storeId}`);
  }, [navigate, offers, boundaries, activeIndex, multiCategory]);

  const handleOpenDetails = useCallback((item) => {
    if (!item?._id || isCategoryItem(item)) return;
    saveResumeState({
      offers,
      boundaries,
      initialIndex: activeIndex,
      multiCategory,
    });
    const path = isProductItem(item) ? `/product/${item._id}` : `/offer/${item._id}`;
    navigate(path);
  }, [navigate, offers, boundaries, activeIndex, multiCategory]);

  useEffect(() => {
    if (!resumeContainer) {
      clearResumeState();
    }
  }, []);

  useEffect(() => {
    viewerMountedRef.current = true;
    return () => {
      viewerMountedRef.current = false;
      if (transitionScrollRafRef.current != null) {
        cancelAnimationFrame(transitionScrollRafRef.current);
        transitionScrollRafRef.current = null;
      }
      transitionLockRef.current = false;
      setTransitionCategory(null);
      setTransitionIntroIndex(null);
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
    const el = containerRef.current;
    if (!el || !offers.length) return;

    const slide = el.querySelector(`[data-reel-item-id="${offers[initialIndex]?._id}"]`);
    if (slide) {
      el.scrollTop = slide.offsetTop;
    }
    preloadRange(initialIndex);
    prevActiveIndexRef.current = initialIndex;
  }, [initialIndex, offers, preloadRange]);

  useEffect(() => {
    if (initialIntroHandledRef.current || !multiCategory || !offers.length) return;

    const item = offers[initialIndex];
    initialIntroHandledRef.current = true;

    if (!item || !isCategoryItem(item)) return undefined;

    const frameId = requestAnimationFrame(() => {
      if (!viewerMountedRef.current) return;
      if (beginCategoryTransition(initialIndex, item)) {
        setActiveIndex(initialIndex);
        const el = containerRef.current;
        const slide = el?.querySelector(`[data-reel-item-id="${item._id}"]`);
        if (slide && el) el.scrollTop = slide.offsetTop;
      }
    });

    return () => cancelAnimationFrame(frameId);
  }, [multiCategory, initialIndex, offers, beginCategoryTransition]);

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

      const nextItem = offers[best];
      if (
        multiCategory
        && nextItem
        && isCategoryItem(nextItem)
        && best > activeIndex
        && beginCategoryTransition(best, nextItem)
      ) {
        setActiveIndex(best);
        preloadRange(best);
        prevActiveIndexRef.current = best;
        const slide = el.querySelector(`[data-reel-item-id="${nextItem._id}"]`);
        if (slide) el.scrollTop = slide.offsetTop;
        return;
      }

      setActiveIndex(best);
      preloadRange(best);
      prevActiveIndexRef.current = best;
    };

    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [activeIndex, preloadRange, multiCategory, offers, beginCategoryTransition]);

  useEffect(() => {
    const item = offers[activeIndex];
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
  }, [activeIndex, offers]);

  useEffect(() => {
    const introIndex = transitionIntroIndexRef.current;
    if (introIndex == null && !transitionCategory) return undefined;

    const el = containerRef.current;
    const item = offers[introIndex ?? activeIndex];
    if (!el || !item || !isCategoryItem(item)) return undefined;

    const slide = el.querySelector(`[data-reel-item-id="${item._id}"]`);
    if (!slide) return undefined;

    const lockScroll = () => {
      if (Math.abs(el.scrollTop - slide.offsetTop) > 2) {
        el.scrollTop = slide.offsetTop;
      }
    };

    lockScroll();
    el.addEventListener('scroll', lockScroll, { passive: true });
    return () => el.removeEventListener('scroll', lockScroll);
  }, [transitionCategory, transitionIntroIndex, activeIndex, offers]);

  useEffect(() => {
    if (!multiCategory) {
      releaseTransition();
      setTransitionCategory(null);
    }
  }, [multiCategory, releaseTransition]);

  const handleShare = (offerId) => recordOfferShare(offerId);

  const renderSlide = (item, i) => (
    <ReelSlide
      key={`${item.__itemType}-${item._id}`}
      item={item}
      isActive={i === activeIndex}
      hideIntroContent={transitionIntroIndex != null && i === transitionIntroIndex}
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

      {activeItem && !isCategoryItem(activeItem) && (
        <ViewerTopbar
          item={activeItem}
          onClose={handleCloseClick}
          onStoreClick={handleStoreClick}
        />
      )}

      {activeItem && isCategoryItem(activeItem) && (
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
        {offers.map(renderSlide)}
      </div>

      {offers.length > 1 && activeIndex < offers.length - 1 && !showTutorial && !transitionCategory && transitionIntroIndex == null && (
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
