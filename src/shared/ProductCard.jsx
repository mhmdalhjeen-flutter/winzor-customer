import React, { memo } from 'react';
import { Eye, Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatPriceWithUnit } from '../utils/currency';
import { resolveProductImage, cloudinarySrcSet } from '../utils/mediaUrl';
import QuickPurchaseControl from '../components/purchase/QuickPurchaseControl';

const ProductCard = ({ product }) => {
  const navigate = useNavigate();
  const imageSrc = resolveProductImage(product, { width: 300 });
  const imageSrcSet = cloudinarySrcSet(product?.image, [300, 600]);

  return (
    <div
      onClick={() => navigate(`/product/${product._id}`)}
      className="bg-white rounded-[24px] border border-gray-100 overflow-hidden shadow-sm cursor-pointer flex flex-col transition-transform duration-200 hover:-translate-y-[3px]"
    >
      <div className="aspect-square bg-gray-50 relative">
        {imageSrc ? (
          <img
            src={imageSrc}
            srcSet={imageSrcSet}
            sizes="300px"
            alt=""
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-300 text-xs font-bold">بدون صورة</div>
        )}
      </div>
      <div className="p-3 flex-1 flex flex-col gap-2">
        <h4 className="font-black text-sm text-gray-900 line-clamp-2">{product.name}</h4>
        <p className="text-primary font-black text-sm">{formatPriceWithUnit(product.price, product.currency, product.priceUnit)}</p>
        <div className="flex items-center gap-1 text-[10px] text-amber-500 font-bold">
          <Star size={10} fill="currentColor" /> {(product.ratingAvg || 0).toFixed(1)}
        </div>
        <div className="flex items-center gap-2 mt-auto pt-1">
          <div className="flex-1 min-w-0">
            <QuickPurchaseControl item={product} itemType="product" />
          </div>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); navigate(`/product/${product._id}`); }}
            aria-label="تفاصيل المنتج"
            className="px-3 py-2 rounded-xl border border-gray-200 text-gray-600 shrink-0"
          >
            <Eye size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default memo(ProductCard);
