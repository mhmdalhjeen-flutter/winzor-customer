/**
 * Covers the pure transforms behind the offline cart: the guest cart, the
 * optimistic patch applied before the API answers, and the re-projection of
 * queued edits on top of a freshly fetched server cart.
 *
 * Run with: node --test tests/
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyCart,
  applyAddToCart,
  applyUpdateCartQty,
  applyRemoveCartItem,
  applyRemoveStoreContainer,
  applyCartLineTarget,
  applyPendingCartLines,
  MAX_LINE_QUANTITY,
} from '../src/utils/cartMutations.js';

const STORE = { _id: 'store-1', name: 'متجر التجربة' };

function product(id, price = 10) {
  return { _id: id, name: `منتج ${id}`, price, store: STORE };
}

function firstRow(cart) {
  return cart.containers[0]?.items[0];
}

test('add creates the store basket and the line total', () => {
  const cart = applyAddToCart(emptyCart(), {
    item: product('p1', 12.5),
    itemType: 'product',
    quantity: 2,
  });

  assert.equal(cart.containers.length, 1);
  assert.equal(cart.containers[0].storeName, STORE.name);
  assert.equal(firstRow(cart).quantity, 2);
  assert.equal(cart.total, 25);
});

test('adding the same line again accumulates instead of duplicating', () => {
  let cart = applyAddToCart(emptyCart(), { item: product('p1'), itemType: 'product', quantity: 1 });
  cart = applyAddToCart(cart, { item: product('p1'), itemType: 'product', quantity: 2 });

  assert.equal(cart.containers[0].items.length, 1);
  assert.equal(firstRow(cart).quantity, 3);
});

test('quantity is capped so offline tapping cannot exceed the line limit', () => {
  let cart = applyAddToCart(emptyCart(), {
    item: product('p1'), itemType: 'product', quantity: MAX_LINE_QUANTITY,
  });
  cart = applyAddToCart(cart, { item: product('p1'), itemType: 'product', quantity: 5 });

  assert.equal(firstRow(cart).quantity, MAX_LINE_QUANTITY);
});

test('value purchase keeps the requested amount as the line total', () => {
  const cart = applyAddToCart(emptyCart(), {
    item: product('p1', 10),
    itemType: 'product',
    purchaseMethod: 'price',
    requestedAmount: 40,
  });

  const row = firstRow(cart);
  assert.equal(row.purchaseMethod, 'price');
  assert.equal(row.quantity, 1);
  assert.equal(row.requestedAmount, 40);
  assert.equal(cart.total, 40);
});

test('the same item can be held by quantity and by value at once', () => {
  let cart = applyAddToCart(emptyCart(), { item: product('p1'), itemType: 'product', quantity: 1 });
  cart = applyAddToCart(cart, {
    item: product('p1'), itemType: 'product', purchaseMethod: 'price', requestedAmount: 30,
  });

  assert.equal(cart.containers[0].items.length, 2);
});

test('dropping the last line removes the empty basket', () => {
  const cart = applyRemoveCartItem(
    applyAddToCart(emptyCart(), { item: product('p1'), itemType: 'product', quantity: 1 }),
    { itemId: 'p1', itemType: 'product' },
  );

  assert.equal(cart.containers.length, 0);
  assert.equal(cart.total, 0);
});

test('updating to zero removes the line', () => {
  const cart = applyUpdateCartQty(
    applyAddToCart(emptyCart(), { item: product('p1'), itemType: 'product', quantity: 3 }),
    { itemId: 'p1', itemType: 'product', quantity: 0 },
  );

  assert.equal(cart.containers.length, 0);
});

test('confirming an offline order empties only that store basket', () => {
  const other = { _id: 'store-2', name: 'متجر آخر' };
  let cart = applyAddToCart(emptyCart(), { item: product('p1'), itemType: 'product', quantity: 1 });
  cart = applyAddToCart(cart, {
    item: { _id: 'p2', name: 'منتج 2', price: 5, store: other },
    itemType: 'product',
    quantity: 4,
  });

  const after = applyRemoveStoreContainer(cart, 'store-1');
  assert.equal(after.containers.length, 1);
  assert.equal(after.containers[0].storeName, other.name);
  assert.equal(after.total, 20);
});

test('a queued edit replays to its absolute target, not as a delta', () => {
  const cart = applyAddToCart(emptyCart(), { item: product('p1'), itemType: 'product', quantity: 1 });
  const operation = {
    itemId: 'p1', itemType: 'Product', purchaseMethod: 'quantity', targetQuantity: 5,
  };

  const once = applyCartLineTarget(cart, operation);
  const twice = applyCartLineTarget(once, operation);

  assert.equal(firstRow(once).quantity, 5);
  assert.equal(firstRow(twice).quantity, 5, 'replaying must be idempotent');
});

test('a queued edit re-adds a line the server cart does not have yet', () => {
  const operation = {
    itemId: 'p1',
    itemType: 'Product',
    purchaseMethod: 'quantity',
    targetQuantity: 2,
    item: product('p1'),
  };

  const cart = applyCartLineTarget(emptyCart(), operation);
  assert.equal(firstRow(cart).quantity, 2);
});

test('a queued removal survives a refetch of a stale server cart', () => {
  const serverCart = applyAddToCart(emptyCart(), {
    item: product('p1'), itemType: 'product', quantity: 3,
  });

  const projected = applyPendingCartLines(serverCart, [
    { itemId: 'p1', itemType: 'Product', purchaseMethod: 'quantity', targetQuantity: 0 },
  ]);

  assert.equal(projected.containers.length, 0);
});

test('queued edits are projected oldest-first so the last intent wins', () => {
  const serverCart = emptyCart();
  const projected = applyPendingCartLines(serverCart, [
    {
      itemId: 'p1', itemType: 'Product', purchaseMethod: 'quantity', targetQuantity: 1, item: product('p1'),
    },
    {
      itemId: 'p1', itemType: 'Product', purchaseMethod: 'quantity', targetQuantity: 4, item: product('p1'),
    },
  ]);

  assert.equal(firstRow(projected).quantity, 4);
});
