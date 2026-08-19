import useCartSummary from './useCartSummary';
import useCartMutations from './useCartMutations';
import { findCartRow } from '../utils/cartHelpers';
import { normalizePurchaseMode, resolveActivePurchaseMethod } from '../utils/purchaseMode';

/**
 * Shared cart + purchase-mode wiring for catalog cards, reels, and saved items.
 * Keeps ItemPurchaseControls props consistent with product/offer detail pages.
 */
export default function useQuickPurchase(item, itemType, {
  onAdd: onAddOverride,
  onUpdate: onUpdateOverride,
  skipCart = false,
  currentQty: currentQtyOverride,
  currentAmount: currentAmountOverride,
  currentMethod: currentMethodOverride,
  mutations = {},
  store = null,
} = {}) {
  const { data: cartStats } = useCartSummary();
  const { addToCart, updateLine, confirmDialog } = useCartMutations(mutations);

  const purchaseMode = normalizePurchaseMode(item?.purchaseMode);
  const qtyRow = skipCart ? null : findCartRow(cartStats, item?._id, itemType, 'quantity');
  const priceRow = skipCart ? null : findCartRow(cartStats, item?._id, itemType, 'price');
  const activeMethod = currentMethodOverride
    ?? resolveActivePurchaseMethod(purchaseMode, qtyRow, priceRow);

  const handleAdd = onAddOverride ?? (({ purchaseMethod, quantity, requestedAmount }) => {
    addToCart({
      item,
      itemType,
      quantity,
      purchaseMethod,
      requestedAmount,
      store: store || item?.store,
    });
  });

  const handleUpdate = onUpdateOverride ?? (({ purchaseMethod, quantity, requestedAmount }) => {
    updateLine({
      itemId: item._id,
      itemType,
      quantity: quantity ?? 0,
      purchaseMethod,
      requestedAmount,
    });
  });

  return {
    purchaseMode,
    confirmDialog,
    controlsProps: {
      item,
      itemType,
      currency: item?.currency,
      compact: true,
      currentQty: currentQtyOverride ?? (qtyRow?.quantity || 0),
      currentAmount: currentAmountOverride ?? (priceRow?.requestedAmount ?? priceRow?.lineTotal ?? 0),
      currentMethod: activeMethod,
      onAdd: handleAdd,
      onUpdate: handleUpdate,
    },
  };
}
