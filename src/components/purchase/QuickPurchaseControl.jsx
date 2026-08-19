import ItemPurchaseControls from './ItemPurchaseControls';
import useQuickPurchase from '../../hooks/useQuickPurchase';

/**
 * Compact quick-purchase control for product/offer cards, reels, and saved items.
 * Uses the same purchaseMode source of truth and cart contract as detail pages.
 */
export default function QuickPurchaseControl({
  item,
  itemType = 'product',
  busy = false,
  onAdd,
  onUpdate,
  skipCart = false,
  currentQty,
  currentAmount,
  currentMethod,
  mutations,
  store = null,
}) {
  const { controlsProps, confirmDialog } = useQuickPurchase(item, itemType, {
    onAdd,
    onUpdate,
    skipCart,
    currentQty,
    currentAmount,
    currentMethod,
    mutations,
    store,
  });

  return (
    <>
      <ItemPurchaseControls {...controlsProps} busy={busy} />
      {confirmDialog}
    </>
  );
}
