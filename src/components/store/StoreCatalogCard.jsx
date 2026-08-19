import React, { forwardRef } from 'react';
import { Eye, ImageOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../shared/Toast';
import useCartSummary from '../../hooks/useCartSummary';
import useCartMutations from '../../hooks/useCartMutations';
import { findCartRow } from '../../utils/cartHelpers';
import { normalizePurchaseMode, resolveActivePurchaseMethod } from '../../utils/purchaseMode';
import { formatPriceWithUnit } from '../../utils/currency';
import { getOfferBadge, getOfferPricing } from '../../components/OfferPriceDisplay';
import QuickPurchaseControl from '../purchase/QuickPurchaseControl';
import {
  addReplacementDraftItem,
  removeReplacementDraftItem,
  getReplacementDraft,
} from '../../utils/replacementDraft';

function CatalogCardPricing({ item, itemType, priceLabel }) {
  const isOffer = itemType === 'offer' || itemType === 'Offer';

  if (isOffer) {
    const pricing = getOfferPricing(item);
    const badge = pricing?.badge || getOfferBadge(item);
    const showCompare = pricing?.showCompare ?? false;
    const oldPrice = pricing?.originalPrice;
    const newPrice = pricing?.finalPrice;
    const currency = pricing?.currency || item?.currency;
    const priceUnit = pricing?.priceUnit || item?.priceUnit;

    if (newPrice == null && !badge && !priceLabel) return null;

    return (
      <div className="store-catalog-card__pricing">
        <div className="store-catalog-card__price-row">
          {newPrice != null ? (
            <span className="store-catalog-card__price-new">
              {pricing?.displayNew || formatPriceWithUnit(newPrice, currency, priceUnit)}
            </span>
          ) : priceLabel ? (
            <span className="store-catalog-card__price-new">{priceLabel}</span>
          ) : (
            <span className="store-catalog-card__price-new store-catalog-card__price-new--badge">{badge}</span>
          )}
          {showCompare && oldPrice != null && (
            <span className="store-catalog-card__price-old">
              {pricing?.displayOld || formatPriceWithUnit(oldPrice, currency, priceUnit)}
            </span>
          )}
        </div>
        {badge && newPrice != null && (
          <span className="store-catalog-card__discount-badge">{badge}</span>
        )}
      </div>
    );
  }

  const label = priceLabel || formatPriceWithUnit(item?.price, item?.currency, item?.priceUnit);
  if (!label) return null;

  return <p className="store-catalog-card__price">{label}</p>;
}

const StoreCatalogCard = forwardRef(function StoreCatalogCard({
  item,
  itemType,
  title,
  priceLabel,
  imageSrc,
  imageSrcSet,
  detailPath,
  unavailable = false,
  replacementMode = false,
  replaceOrderId = null,
  onReplacementChange = null,
  store = null,
}, ref) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { data: cartStats } = useCartSummary();
  const { addToCart, updateLine, confirmDialog } = useCartMutations();

  const isOffer = itemType === 'offer' || itemType === 'Offer';
  const offerBadge = isOffer ? (getOfferPricing(item)?.badge || getOfferBadge(item)) : null;

  const purchaseMode = normalizePurchaseMode(item?.purchaseMode);
  const normalizedType = isOffer ? 'Offer' : 'Product';
  const qtyRow = replacementMode ? null : findCartRow(cartStats, item._id, itemType, 'quantity');
  const priceRow = replacementMode ? null : findCartRow(cartStats, item._id, itemType, 'price');
  const activeMethod = resolveActivePurchaseMethod(purchaseMode, qtyRow, priceRow);
  const draftRow = replacementMode && replaceOrderId
    ? getReplacementDraft(replaceOrderId).find(
      (row) => String(row.itemId) === String(item._id)
        && row.itemType === normalizedType
        && (row.purchaseMethod || 'quantity') === activeMethod
    )
    : null;
  const currentQty = replacementMode
    ? (draftRow?.quantity || 0)
    : (qtyRow?.quantity || 0);
  const currentAmount = replacementMode
    ? (draftRow?.requestedAmount || 0)
    : (priceRow?.requestedAmount ?? priceRow?.lineTotal ?? 0);

  const handleAdd = ({ purchaseMethod, quantity, requestedAmount }) => {
    if (replacementMode && replaceOrderId) {
      addReplacementDraftItem(replaceOrderId, {
        itemId: item._id,
        itemType: normalizedType,
        purchaseMethod: purchaseMethod || 'quantity',
        quantity,
        requestedAmount,
        name: title || item.name || item.title || '',
        price: item.price ?? item.finalPrice ?? 0,
        image: imageSrc || '',
      });
      toast('تمت الإضافة للبدائل', 'success');
      onReplacementChange?.();
      return;
    }
    addToCart({ item, itemType, quantity, purchaseMethod, requestedAmount, store: item.store || store });
  };

  const handleUpdate = ({ purchaseMethod, quantity, requestedAmount }) => {
    if (replacementMode && replaceOrderId) {
      const method = purchaseMethod || 'quantity';
      if ((method === 'quantity' && (!quantity || quantity <= 0))
        || (method === 'price' && (!requestedAmount || requestedAmount <= 0))) {
        removeReplacementDraftItem(replaceOrderId, item._id, normalizedType, method);
      } else {
        addReplacementDraftItem(replaceOrderId, {
          itemId: item._id,
          itemType: normalizedType,
          purchaseMethod: method,
          quantity,
          requestedAmount,
          name: title || item.name || item.title || '',
          price: item.price ?? item.finalPrice ?? 0,
          image: imageSrc || '',
        });
      }
      onReplacementChange?.();
      return;
    }
    updateLine({
      itemId: item._id,
      itemType,
      quantity: quantity ?? 0,
      purchaseMethod,
      requestedAmount,
    });
  };

  const openDetails = (event) => {
    event.stopPropagation();
    navigate(detailPath);
  };

  return (
    <article
      ref={ref}
      className={`store-catalog-card${unavailable ? ' store-catalog-card--unavailable' : ''}${isOffer ? ' store-catalog-card--offer' : ''}`}
      onClick={() => navigate(detailPath)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter') navigate(detailPath); }}
    >
      <div className="store-catalog-card__media">
        {imageSrc ? (
          <img
            src={imageSrc}
            srcSet={imageSrcSet}
            sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 220px"
            alt=""
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="store-catalog-card__placeholder">
            <ImageOff size={32} strokeWidth={1.5} />
          </div>
        )}
        {isOffer && offerBadge && (
          <span className="store-catalog-card__ribbon">{offerBadge}</span>
        )}
        {unavailable && (
          <span className="store-catalog-card__status-badge">غير متوفر</span>
        )}
      </div>

      <div className="store-catalog-card__body">
        <div className="store-catalog-card__info">
          <h4 className="store-catalog-card__title">{title}</h4>
          <CatalogCardPricing item={item} itemType={itemType} priceLabel={priceLabel} />
        </div>

        {unavailable ? (
          <p className="store-catalog-card__unavailable">غير متوفر حالياً</p>
        ) : (
          <div className="store-catalog-card__actions">
            <QuickPurchaseControl
              item={item}
              itemType={itemType}
              store={item.store || store}
              skipCart={replacementMode}
              currentQty={currentQty}
              currentAmount={currentAmount}
              currentMethod={activeMethod}
              onAdd={handleAdd}
              onUpdate={handleUpdate}
            />

            <button
              type="button"
              className="store-catalog-card__details"
              onClick={openDetails}
              aria-label={`تفاصيل ${title}`}
            >
              <Eye size={14} strokeWidth={2.2} aria-hidden />
              <span>تفاصيل</span>
            </button>
          </div>
        )}
      </div>
      {confirmDialog}
    </article>
  );
});

export default StoreCatalogCard;
