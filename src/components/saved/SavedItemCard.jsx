import React from 'react';
import { Eye, ImageOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import useCartSummary from '../../hooks/useCartSummary';
import useCartMutations from '../../hooks/useCartMutations';
import { findCartRow } from '../../utils/cartHelpers';
import { normalizePurchaseMode, resolveActivePurchaseMethod } from '../../utils/purchaseMode';
import { resolveSavedItemType } from '../../utils/savedItems';
import { resolveProductImage, resolveOfferImage, cloudinarySrcSet } from '../../utils/mediaUrl';
import { formatPriceWithUnit } from '../../utils/currency';
import OfferPriceDisplay from '../OfferPriceDisplay';
import ItemPurchaseControls from '../purchase/ItemPurchaseControls';
import '../../styles/savedItems.css';

export default function SavedItemCard({ item }) {
  const navigate = useNavigate();
  const { data: cartStats } = useCartSummary();
  const { addToCart, updateLine } = useCartMutations();

  const itemType = resolveSavedItemType(item);
  const isOffer = itemType === 'offer';
  const detailPath = isOffer ? `/offer/${item._id}` : `/product/${item._id}`;
  const title = isOffer ? item.title : item.name;

  const purchaseMode = normalizePurchaseMode(item?.purchaseMode);
  const cartItemType = isOffer ? 'offer' : 'product';
  const qtyRow = findCartRow(cartStats, item._id, cartItemType, 'quantity');
  const priceRow = findCartRow(cartStats, item._id, cartItemType, 'price');
  const activeMethod = resolveActivePurchaseMethod(purchaseMode, qtyRow, priceRow);

  const imageSrc = isOffer
    ? resolveOfferImage(item, { width: 240 })
    : resolveProductImage(item, { width: 240 });
  const imageSrcSet = cloudinarySrcSet(item?.image, [240, 480]);

  const handleAdd = ({ purchaseMethod, quantity, requestedAmount }) => {
    addToCart({ item, itemType: cartItemType, quantity, purchaseMethod, requestedAmount });
  };

  const handleUpdate = ({ purchaseMethod, quantity, requestedAmount }) => {
    updateLine({
      itemId: item._id,
      itemType: cartItemType,
      quantity: quantity ?? 0,
      purchaseMethod,
      requestedAmount,
    });
  };

  return (
    <article
      className="saved-item-card"
      onClick={() => navigate(detailPath)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter') navigate(detailPath); }}
    >
      <div className="saved-item-card__media">
        {imageSrc ? (
          <img src={imageSrc} srcSet={imageSrcSet} sizes="120px" alt="" loading="lazy" decoding="async" />
        ) : (
          <div className="saved-item-card__placeholder"><ImageOff size={22} /></div>
        )}
      </div>

      <div className="saved-item-card__body">
        <h3 className="saved-item-card__title">{title}</h3>
        <p className="saved-item-card__store">{item.store?.name || 'متجر'}</p>
        {isOffer ? (
          <OfferPriceDisplay
            offer={item}
            oldClassName="saved-item-card__old-price"
            newClassName="saved-item-card__price"
            badgeClassName="hidden"
          />
        ) : (
          <p className="saved-item-card__price">
            {formatPriceWithUnit(item.price, item.currency, item.priceUnit)}
          </p>
        )}

        <div className="saved-item-card__actions" onClick={(e) => e.stopPropagation()}>
          <ItemPurchaseControls
            item={item}
            itemType={cartItemType}
            currency={item?.currency}
            compact
            currentQty={qtyRow?.quantity || 0}
            currentAmount={priceRow?.requestedAmount ?? priceRow?.lineTotal ?? 0}
            currentMethod={activeMethod}
            onAdd={handleAdd}
            onUpdate={handleUpdate}
          />
          <button
            type="button"
            className="saved-item-card__details"
            onClick={() => navigate(detailPath)}
          >
            <Eye size={14} strokeWidth={2.2} />
            التفاصيل
          </button>
        </div>
      </div>
    </article>
  );
}
