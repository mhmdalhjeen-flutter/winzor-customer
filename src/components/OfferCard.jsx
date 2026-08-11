import React, { memo } from 'react';
import { Tag, MapPin, ImageOff, Eye, Bookmark } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import OfferPriceDisplay, { getOfferBadge } from './OfferPriceDisplay';
import { resolveOfferImage, cloudinarySrcSet } from '../utils/mediaUrl';
import { findCartRow } from '../utils/cartHelpers';
import { normalizePurchaseMode, resolveActivePurchaseMethod } from '../utils/purchaseMode';
import useCartSummary from '../hooks/useCartSummary';
import useCartMutations from '../hooks/useCartMutations';
import ItemPurchaseControls from './purchase/ItemPurchaseControls';

export { getOfferBadge };

const OfferCard = ({ offer, favorited = false, onToggleFavorite }) => {
  const navigate = useNavigate();
  const { data: cartStats } = useCartSummary();
  const { addToCart, updateLine } = useCartMutations();

  const goDetails = () => navigate(`/offer/${offer._id}`);

  const handleFav = (e) => {
    e.stopPropagation();
    onToggleFavorite?.(offer);
  };

  const purchaseMode = normalizePurchaseMode(offer?.purchaseMode);
  const qtyRow = findCartRow(cartStats, offer._id, 'offer', 'quantity');
  const priceRow = findCartRow(cartStats, offer._id, 'offer', 'price');
  const activeMethod = resolveActivePurchaseMethod(purchaseMode, qtyRow, priceRow);

  const handleAdd = ({ purchaseMethod, quantity, requestedAmount }) => {
    addToCart({ item: offer, itemType: 'offer', quantity, purchaseMethod, requestedAmount });
  };

  const handleUpdate = ({ purchaseMethod, quantity, requestedAmount }) => {
    updateLine({
      itemId: offer._id,
      itemType: 'offer',
      quantity: quantity ?? 0,
      purchaseMethod,
      requestedAmount,
    });
  };

  const imageSrc = resolveOfferImage(offer, { width: 300 });
  const imageSrcSet = cloudinarySrcSet(offer?.image, [300, 600]);

  return (
    <div
      onClick={goDetails}
      className="bg-white/5 border border-white/10 rounded-[28px] overflow-hidden backdrop-blur-md group cursor-pointer flex flex-col transition-transform duration-200 hover:-translate-y-1"
    >
      <div className="relative aspect-video bg-white/10">
        {imageSrc ? (
          <img
            src={imageSrc}
            srcSet={imageSrcSet}
            sizes="300px"
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
            alt={offer.title}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-white/30">
            <ImageOff size={28} />
          </div>
        )}
        <div className="absolute top-2 right-2 bg-primary text-white text-[10px] font-black px-2 py-1 rounded-full shadow-lg">
          {getOfferBadge(offer)}
        </div>
        {onToggleFavorite && (
          <button
            onClick={handleFav}
            aria-label={favorited ? 'إزالة من المحفوظات' : 'حفظ في المحفوظات'}
            className={`absolute top-2 left-2 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-all ${
              favorited ? 'bg-emerald-600/90 text-white' : 'bg-black/40 text-white/80 hover:bg-black/60'
            }`}
          >
            <Bookmark size={15} fill={favorited ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      <div className="p-4 space-y-2 flex flex-col flex-1">
        <h4 className="text-white text-sm font-black line-clamp-1">{offer.title}</h4>

        <div className="flex justify-between items-center">
          <span className="text-[10px] text-white/40 font-bold flex items-center gap-1">
            <Tag size={11} /> {offer.store?.name || 'متجر'}
          </span>
          {offer.store?.region && (
            <span className="flex items-center gap-1 text-white/40 text-[10px] font-bold">
              <MapPin size={11} /> {offer.store.region}
            </span>
          )}
        </div>

        <OfferPriceDisplay
          offer={offer}
          oldClassName="text-white/40 font-bold text-sm line-through"
          newClassName="text-primary-light font-black text-lg"
          badgeClassName="text-[10px] font-black px-2 py-0.5 rounded-full bg-white/10 text-white/80"
        />

        <div className="flex items-center gap-2 pt-1 mt-auto">
          <div className="flex-1 min-w-0">
            <ItemPurchaseControls
              item={offer}
              itemType="offer"
              currency={offer?.currency}
              compact
              currentQty={qtyRow?.quantity || 0}
              currentAmount={priceRow?.requestedAmount ?? priceRow?.lineTotal ?? 0}
              currentMethod={activeMethod}
              onAdd={handleAdd}
              onUpdate={handleUpdate}
            />
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); goDetails(); }}
            aria-label="تفاصيل العرض"
            className="bg-white/10 hover:bg-white/20 text-white text-[11px] font-black px-3 py-2 rounded-xl flex items-center justify-center gap-1 transition-all shrink-0"
          >
            <Eye size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default memo(OfferCard);
