import {
  emptyCart,
  applyAddToCart,
  applyUpdateCartQty,
  applyRemoveCartItem,
} from './cartMutations';

const GUEST_CART_KEY = 'winzor_guest_cart';

export function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return emptyCart();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.containers)) return emptyCart();
    return parsed;
  } catch {
    return emptyCart();
  }
}

function writeGuestCart(cart) {
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
  } catch {
    /* ignore quota errors */
  }
  return cart;
}

export function clearGuestCart() {
  try {
    localStorage.removeItem(GUEST_CART_KEY);
  } catch {
    /* ignore */
  }
}

export function addToGuestCart({ item, itemType, quantity = 1, purchaseMethod = 'quantity', requestedAmount }) {
  if (!item?._id) return readGuestCart();
  return writeGuestCart(
    applyAddToCart(readGuestCart(), { item, itemType, quantity, purchaseMethod, requestedAmount }),
  );
}

export function updateGuestCartQty({ itemId, itemType, quantity, purchaseMethod = 'quantity', requestedAmount }) {
  return writeGuestCart(
    applyUpdateCartQty(readGuestCart(), {
      itemId, itemType, quantity, purchaseMethod, requestedAmount,
    }),
  );
}

export function removeFromGuestCart({ itemId, itemType, purchaseMethod = 'quantity' }) {
  return writeGuestCart(
    applyRemoveCartItem(readGuestCart(), { itemId, itemType, purchaseMethod }),
  );
}

export function hasGuestCartItems() {
  const cart = readGuestCart();
  return (cart.containers || []).some((c) => (c.items || []).length > 0);
}
