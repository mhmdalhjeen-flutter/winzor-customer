import React from 'react';
import { Eye, ImageOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { resolveSavedItemType } from '../../utils/savedItems';
import { resolveProductImage, resolveOfferImage, cloudinarySrcSet } from '../../utils/mediaUrl';
import { formatPriceWithUnit } from '../../utils/currency';
import OfferPriceDisplay from '../OfferPriceDisplay';
import QuickPurchaseControl from '../purchase/QuickPurchaseControl';
import '../../styles/savedItems.css';

export default function SavedItemCard({ item }) {
  const navigate = useNavigate();

  const itemType = resolveSavedItemType(item);
  const isOffer = itemType === 'offer';
  const detailPath = isOffer ? `/offer/${item._id}` : `/product/${item._id}`;
  const title = isOffer ? item.title : item.name;
  const cartItemType = isOffer ? 'offer' : 'product';

  const imageSrc = isOffer
    ? resolveOfferImage(item, { width: 240 })
    : resolveProductImage(item, { width: 240 });
  const imageSrcSet = cloudinarySrcSet(item?.image, [240, 480]);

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
          <QuickPurchaseControl item={item} itemType={cartItemType} />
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
