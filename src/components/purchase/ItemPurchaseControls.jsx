import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Minus, Loader2 } from 'lucide-react';
import {
  normalizePurchaseMode,
  getDefaultPurchaseMethod,
  supportsQuantity,
  supportsPrice,
  parseRequestedAmountInput,
} from '../../utils/purchaseMode';
import { formatPrice } from '../../utils/currency';
import '../../styles/itemPurchase.css';

/**
 * Inline purchase controls for catalog cards, reels, saved items, and detail pages.
 * compact = true → progressive add UX (cards/reels/saved)
 * compact = false → full controls on product/offer detail (unchanged layout)
 */
export default function ItemPurchaseControls({
  item,
  itemType = 'product',
  currency = 'ILS',
  compact = true,
  busy = false,
  onAdd,
  onUpdate,
  currentQty = 0,
  currentAmount = 0,
  currentMethod,
}) {
  const purchaseMode = normalizePurchaseMode(item?.purchaseMode);
  const showQty = supportsQuantity(purchaseMode);
  const showPrice = supportsPrice(purchaseMode);
  const showToggle = purchaseMode === 'both';
  const isQtyOnly = purchaseMode === 'quantity';
  const isPriceOnly = purchaseMode === 'price';

  const [method, setMethod] = useState(() => {
    if (currentMethod != null) return currentMethod;
    if (compact && purchaseMode === 'both') return null;
    return getDefaultPurchaseMethod(purchaseMode);
  });
  const [amountInput, setAmountInput] = useState(
    () => (currentAmount > 0 ? String(currentAmount) : ''),
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuUp, setMenuUp] = useState(false);
  const [priceDraftOpen, setPriceDraftOpen] = useState(false);
  const [draftQty, setDraftQty] = useState(1);
  const anchorRef = useRef(null);

  const activeMethod = showToggle ? method : (showPrice && !showQty ? 'price' : 'quantity');
  const inCart = activeMethod === 'price'
    ? currentAmount > 0
    : activeMethod === 'quantity'
      ? currentQty > 0
      : false;

  useEffect(() => {
    if (currentMethod != null) {
      setMethod(currentMethod);
      return;
    }
    if (showToggle && compact) {
      setMethod(null);
      setPriceDraftOpen(false);
      setMenuOpen(false);
    }
  }, [currentMethod, showToggle, compact]);

  useEffect(() => {
    if (currentAmount > 0) setAmountInput(String(currentAmount));
  }, [currentAmount]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDoc = (event) => {
      if (anchorRef.current && !anchorRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDoc);
    return () => document.removeEventListener('pointerdown', onDoc);
  }, [menuOpen]);

  const openMenu = useCallback(() => {
    if (anchorRef.current) {
      const rect = anchorRef.current.getBoundingClientRect();
      setMenuUp(rect.bottom > window.innerHeight * 0.62);
    }
    setMenuOpen(true);
  }, []);

  const handleMethodChange = (next) => {
    setMethod(next);
    setMenuOpen(false);
    if (next === 'price') {
      setPriceDraftOpen(true);
      setDraftQty(1);
    } else {
      setPriceDraftOpen(false);
      setDraftQty(1);
    }
    if (onUpdate && inCart) {
      if (next === 'price' && amountInput) {
        onUpdate({ purchaseMethod: 'price', requestedAmount: amountInput, quantity: 1 });
      } else if (next === 'quantity' && currentQty > 0) {
        onUpdate({ purchaseMethod: 'quantity', quantity: currentQty });
      }
    }
  };

  const addByQty = (e, qty) => {
    e?.stopPropagation?.();
    if (busy) return;
    onAdd?.({ purchaseMethod: 'quantity', quantity: qty });
    setDraftQty(1);
  };

  const addByPrice = (e) => {
    e?.stopPropagation?.();
    if (busy) return;
    const val = parseRequestedAmountInput(amountInput);
    if (val == null) return;
    onAdd?.({ purchaseMethod: 'price', requestedAmount: val, quantity: 1 });
    setPriceDraftOpen(false);
  };

  const changeQty = (e, nextQty) => {
    e?.stopPropagation?.();
    if (busy) return;
    onUpdate?.({ purchaseMethod: 'quantity', quantity: nextQty });
  };

  const changeAmount = (e) => {
    e?.stopPropagation?.();
    if (busy) return;
    const val = parseRequestedAmountInput(amountInput);
    if (val == null) {
      onUpdate?.({ purchaseMethod: 'price', quantity: 0 });
      return;
    }
    onUpdate?.({ purchaseMethod: 'price', requestedAmount: val, quantity: 1 });
  };

  const handlePrimaryAdd = (e) => {
    e?.stopPropagation?.();
    if (busy) return;
    if (isQtyOnly) {
      addByQty(e, 1);
      return;
    }
    if (isPriceOnly) {
      setPriceDraftOpen(true);
      return;
    }
    if (showToggle) {
      openMenu();
    }
  };

  const currencyGlyph = formatPrice(0, currency).replace(/[\d.,\s]/g, '').trim() || '₪';

  const renderQtyControls = () => (
    <div className="item-purchase__qty">
      <button type="button" className="item-purchase__qty-btn" disabled={busy} onClick={(e) => changeQty(e, currentQty - 1)}>
        <Minus size={16} />
      </button>
      <span className="item-purchase__qty-value">{busy ? <Loader2 size={14} className="animate-spin" /> : currentQty}</span>
      <button type="button" className="item-purchase__qty-btn" disabled={busy || currentQty >= 99} onClick={(e) => changeQty(e, currentQty + 1)}>
        <Plus size={16} />
      </button>
    </div>
  );

  const renderPriceRow = ({ confirmInCart = inCart } = {}) => (
    <div className="item-purchase__price-row">
      <div className="item-purchase__price-field">
        <input
          type="text"
          inputMode="decimal"
          className="item-purchase__price-input"
          placeholder="أدخل القيمة"
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value.replace(/[^\d.,]/g, ''))}
          onKeyDown={(e) => { if (e.key === 'Enter') (confirmInCart ? changeAmount(e) : addByPrice(e)); }}
          aria-label="القيمة المطلوبة"
        />
        <span className="item-purchase__currency">{currencyGlyph}</span>
      </div>
      {confirmInCart ? (
        <button type="button" className="item-purchase__confirm" disabled={busy} onClick={changeAmount}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : 'تحديث'}
        </button>
      ) : (
        <button type="button" className="item-purchase__confirm" disabled={busy || !amountInput} onClick={addByPrice}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : (
            <>
              <Plus size={14} strokeWidth={2.5} />
              <span className="item-purchase__add-label">أضف</span>
            </>
          )}
        </button>
      )}
    </div>
  );

  const renderAddButton = () => (
    <button type="button" className="item-purchase__add" disabled={busy} onClick={handlePrimaryAdd}>
      {busy ? <Loader2 size={16} className="animate-spin" /> : (
        <>
          <Plus size={15} strokeWidth={2.5} />
          <span className="item-purchase__add-label">إضافة</span>
        </>
      )}
    </button>
  );

  if ((itemType !== 'product' && itemType !== 'offer') || (!showQty && !showPrice)) {
    return (
      <div className={`item-purchase${compact ? ' item-purchase--compact' : ''}`} onClick={(e) => e.stopPropagation()}>
        {inCart ? renderQtyControls() : renderAddButton()}
      </div>
    );
  }

  if (!compact) {
    return (
      <div className="item-purchase" onClick={(e) => e.stopPropagation()}>
        {showToggle && (
          <div className="item-purchase__toggle">
            <button
              type="button"
              className={activeMethod === 'quantity' ? 'active' : ''}
              onClick={() => handleMethodChange('quantity')}
            >
              بالكمية
            </button>
            <button
              type="button"
              className={activeMethod === 'price' ? 'active' : ''}
              onClick={() => handleMethodChange('price')}
            >
              بالقيمة
            </button>
          </div>
        )}

        {activeMethod === 'price' ? renderPriceRow() : inCart ? renderQtyControls() : renderAddButton()}
      </div>
    );
  }

  const showCompactPrice = inCart
    ? activeMethod === 'price'
    : isPriceOnly
      || (showToggle && activeMethod === 'price' && priceDraftOpen);

  const showCompactQtyDraft = !inCart && showToggle && activeMethod === 'quantity' && !menuOpen;
  const showCompactQtyActive = inCart && (isQtyOnly || activeMethod === 'quantity');

  const showCompactAdd = !inCart
    && !menuOpen
    && !priceDraftOpen
    && !showCompactQtyDraft
    && !isPriceOnly
    && !(showToggle && activeMethod === 'price');

  return (
    <div
      ref={anchorRef}
      className={`item-purchase item-purchase--compact item-purchase--anchor${menuOpen ? ' item-purchase--menu-open' : ''}`}
      onClick={(e) => e.stopPropagation()}
    >
      {showCompactAdd && renderAddButton()}

      {menuOpen && showToggle && !inCart && (
        <div className={`item-purchase__menu${menuUp ? ' item-purchase__menu--up' : ''}`} role="menu">
          <button type="button" role="menuitem" onClick={() => handleMethodChange('quantity')}>بالكمية</button>
          <button type="button" role="menuitem" onClick={() => handleMethodChange('price')}>بالقيمة</button>
        </div>
      )}

      {showCompactQtyDraft && (
        <div className="item-purchase__draft-row">
          <div className="item-purchase__qty item-purchase__qty--draft">
            <button
              type="button"
              className="item-purchase__qty-btn"
              disabled={busy || draftQty <= 1}
              onClick={(e) => { e.stopPropagation(); setDraftQty((q) => Math.max(1, q - 1)); }}
            >
              <Minus size={16} />
            </button>
            <span className="item-purchase__qty-value">{draftQty}</span>
            <button
              type="button"
              className="item-purchase__qty-btn"
              disabled={busy || draftQty >= 99}
              onClick={(e) => { e.stopPropagation(); setDraftQty((q) => Math.min(99, q + 1)); }}
            >
              <Plus size={16} />
            </button>
          </div>
          <button
            type="button"
            className="item-purchase__confirm"
            disabled={busy}
            onClick={(e) => addByQty(e, draftQty)}
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : (
              <>
                <Plus size={14} strokeWidth={2.5} />
                <span className="item-purchase__add-label">أضف</span>
              </>
            )}
          </button>
        </div>
      )}

      {showCompactQtyActive && renderQtyControls()}
      {showCompactPrice && renderPriceRow()}
    </div>
  );
}
