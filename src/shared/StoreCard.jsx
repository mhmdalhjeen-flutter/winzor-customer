import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Pin, Star, Info } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { resolveStoreLogo, storeLogoPlaceholder } from '../utils/mediaUrl';
import VerifiedBadge from '../components/marketplace/VerifiedBadge';
import StoreInfoModal from '../components/store/StoreInfoModal';

const StoreCard = ({
  store,
  membershipStatus,
  isPinned = false,
  onTogglePin,
  compact = false,
}) => {
  const navigate = useNavigate();
  const [infoOpen, setInfoOpen] = useState(false);
  const logo = resolveStoreLogo(store, { width: 320 }) || storeLogoPlaceholder(store);
  const location = store.subRegion || store.region;
  const isMember = membershipStatus === 'member';
  const widthClass = compact ? 'w-[168px] sm:w-[176px]' : 'w-[218px] sm:w-[236px]';
  const logoHeight = compact ? 'h-[84px] sm:h-[88px]' : 'h-[100px] sm:h-[106px]';

  const handlePinClick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    onTogglePin?.();
  };

  const handleInfoClick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setInfoOpen(true);
  };

  return (
    <motion.div
      layout
      className={`store-card-shell ${widthClass} shrink-0`}
      whileTap={{ scale: 0.985 }}
    >
      <motion.button
        type="button"
        onClick={() => navigate(`/store/${store._id || store.id}`)}
        className={`store-card w-full bg-white rounded-[20px] border border-gray-100/90 shadow-[0_4px_16px_rgba(15,23,42,0.06)] overflow-hidden text-right transition-shadow hover:shadow-[0_8px_24px_rgba(15,23,42,0.1)] ${isPinned ? 'store-card--pinned' : ''}`}
      >
        <div className={`store-card__logo-wrap ${logoHeight} bg-gradient-to-br from-gray-50 to-gray-100 relative`}>
          <img
            src={logo}
            alt=""
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
          />
          {store.isVerifiedStore && (
            <span className="store-card__verified-dot" aria-hidden />
          )}
          {isMember && (
            <span className="absolute top-1.5 right-1.5 z-[1] text-[8.5px] bg-emerald-600/92 text-white px-1.5 py-0.5 rounded-full font-black shadow-sm">
              عضو
            </span>
          )}
          {membershipStatus === 'pending' && (
            <span className="absolute top-1.5 right-1.5 z-[1] text-[8.5px] bg-amber-500/92 text-white px-1.5 py-0.5 rounded-full font-black shadow-sm">
              قيد الانتظار
            </span>
          )}
        </div>

        <div className={`px-2.5 ${compact ? 'py-1.5' : 'py-2'} space-y-1`}>
          <div className="space-y-0.5">
            <h4 className={`font-black text-gray-900 leading-snug line-clamp-2 ${compact ? 'text-[12px]' : 'text-[13px]'}`}>
              {store.name}
            </h4>
            {store.isVerifiedStore && <VerifiedBadge className="!text-[8px]" />}
          </div>

          <p className={`text-gray-500 flex items-center gap-1 font-bold truncate ${compact ? 'text-[10px]' : 'text-[10.5px]'}`}>
            <MapPin size={10} className="shrink-0 text-gray-400" />
            <span className="truncate">{location || '—'}</span>
          </p>

          <div className="flex items-center justify-between gap-2 text-[10.5px] font-black">
            <span className="flex items-center gap-0.5 text-amber-500">
              <Star size={11} fill="currentColor" />
              {(store.ratingAvg || 0).toFixed(1)}
            </span>

            {onTogglePin && (
              <span
                className={`store-card__pin ${isPinned ? 'store-card__pin--active' : ''}`}
                role="presentation"
              >
                <Pin size={compact ? 15 : 16} strokeWidth={isPinned ? 2.75 : 2.25} />
              </span>
            )}
          </div>
        </div>
      </motion.button>

      {onTogglePin && (
        <button
          type="button"
          className="store-card-shell__pin-hit"
          aria-label={isPinned ? 'إلغاء تثبيت المتجر' : 'تثبيت المتجر'}
          aria-pressed={isPinned}
          onClick={handlePinClick}
        />
      )}

      <button
        type="button"
        className="store-card-shell__info-hit"
        aria-label="رمز QR للمتجر"
        title="رمز QR للمتجر"
        onClick={handleInfoClick}
      >
        <Info size={14} strokeWidth={2.2} aria-hidden />
      </button>

      <StoreInfoModal
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        store={store}
      />
    </motion.div>
  );
};

export default StoreCard;
