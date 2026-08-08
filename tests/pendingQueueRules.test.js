/**
 * Ordering and cancel-safety rules of the shared offline queue.
 *
 * These are the guards that stop a queued order from reaching the server ahead
 * of the cart edits it was built from, and stop the customer from cancelling
 * an operation something else still depends on.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CART_PIPELINE_CHAIN,
  PENDING_OP_TYPE,
  PENDING_ORDER_STATUS,
  canCancelPendingOp,
  getPendingOpCancelBlockReason,
  getPendingOpChain,
  getPendingOpErrorMessage,
  getPendingOpSubtitle,
  getPendingOpType,
  getPendingOpTypeLabel,
  getPendingOrderStatusLabel,
  isAutoRetryablePendingOrder,
  isNonRetryableOrderError,
  orderModificationChain,
} from '../src/offline/pendingOrdersQueue.js';

function op(overrides) {
  return {
    id: 'op-1',
    createdAt: 1000,
    status: PENDING_ORDER_STATUS.WAITING,
    ...overrides,
  };
}

test('legacy entries without a type are still treated as store orders', () => {
  assert.equal(getPendingOpType({ storeId: 's1' }), PENDING_OP_TYPE.STORE_ORDER);
  assert.equal(
    getPendingOpType({ competitionId: 'c1', isChanceIncrease: true }),
    PENDING_OP_TYPE.COMPETITION_CHANCE,
  );
});

test('cart edits, orders and delivery trips share one dependency chain', () => {
  const chains = [
    PENDING_OP_TYPE.CART_LINE,
    PENDING_OP_TYPE.STORE_ORDER,
    PENDING_OP_TYPE.DELIVERY_TRIP,
  ].map((type) => getPendingOpChain({ type }));

  assert.deepEqual(chains, [CART_PIPELINE_CHAIN, CART_PIPELINE_CHAIN, CART_PIPELINE_CHAIN]);
});

test('a competition entry is independent of the cart chain', () => {
  assert.equal(getPendingOpChain({ type: PENDING_OP_TYPE.COMPETITION_JOIN }), null);
});

test('a cart edit a queued order was built from cannot be cancelled', () => {
  const cartEdit = op({ id: 'edit', type: PENDING_OP_TYPE.CART_LINE, createdAt: 100 });
  const order = op({ id: 'order', type: PENDING_OP_TYPE.STORE_ORDER, createdAt: 200 });

  assert.equal(canCancelPendingOp(cartEdit, [cartEdit, order]), false);
  assert.equal(getPendingOpCancelBlockReason(cartEdit, [cartEdit, order]), 'مرتبط بطلب بانتظار الإرسال');
});

test('a cart edit made after the last order is free to cancel', () => {
  const order = op({ id: 'order', type: PENDING_OP_TYPE.STORE_ORDER, createdAt: 100 });
  const cartEdit = op({ id: 'edit', type: PENDING_OP_TYPE.CART_LINE, createdAt: 200 });

  assert.equal(canCancelPendingOp(cartEdit, [order, cartEdit]), true);
});

test('an order a delivery trip is waiting on cannot be cancelled', () => {
  const order = op({ id: 'order', type: PENDING_OP_TYPE.STORE_ORDER });
  const trip = op({
    id: 'trip', type: PENDING_OP_TYPE.DELIVERY_TRIP, createdAt: 2000, dependsOnOpIds: ['order'],
  });

  assert.equal(canCancelPendingOp(order, [order, trip]), false);
  assert.equal(
    getPendingOpCancelBlockReason(order, [order, trip]),
    'مرتبط بطلب توصيل بانتظار الإرسال',
  );
});

test('the delivery trip itself stays cancellable', () => {
  const order = op({ id: 'order', type: PENDING_OP_TYPE.STORE_ORDER });
  const trip = op({
    id: 'trip', type: PENDING_OP_TYPE.DELIVERY_TRIP, createdAt: 2000, dependsOnOpIds: ['order'],
  });

  assert.equal(canCancelPendingOp(trip, [order, trip]), true);
});

test('nothing can be cancelled mid-upload', () => {
  const uploading = op({
    type: PENDING_OP_TYPE.STORE_ORDER, status: PENDING_ORDER_STATUS.UPLOADING,
  });

  assert.equal(canCancelPendingOp(uploading, [uploading]), false);
  assert.equal(getPendingOpCancelBlockReason(uploading, [uploading]), 'جاري الإرسال حالياً');
});

test('rate limits and business errors are never retried automatically', () => {
  assert.equal(isNonRetryableOrderError({ response: { status: 429 } }), true);
  assert.equal(isNonRetryableOrderError({ response: { status: 409 } }), true);
  assert.equal(isNonRetryableOrderError({ response: { status: 422 } }), true);
  assert.equal(isNonRetryableOrderError({ response: { status: 500 } }), false);
  assert.equal(isNonRetryableOrderError({ response: { status: 408 } }), false);
});

test('modifications of the same order queue behind each other', () => {
  const first = op({ type: PENDING_OP_TYPE.ORDER_MODIFICATION, orderId: 'o1' });
  const second = op({ type: PENDING_OP_TYPE.ORDER_MODIFICATION, orderId: 'o1' });

  assert.equal(getPendingOpChain(first), orderModificationChain('o1'));
  assert.equal(getPendingOpChain(second), getPendingOpChain(first));
});

test('modifications of different orders do not block each other', () => {
  assert.notEqual(
    getPendingOpChain(op({ type: PENDING_OP_TYPE.ORDER_MODIFICATION, orderId: 'o1' })),
    getPendingOpChain(op({ type: PENDING_OP_TYPE.ORDER_MODIFICATION, orderId: 'o2' })),
  );
});

test('a modification a later one was computed against cannot be cancelled', () => {
  const first = op({
    id: 'mod-1', type: PENDING_OP_TYPE.ORDER_MODIFICATION, orderId: 'o1', createdAt: 100,
  });
  const second = op({
    id: 'mod-2', type: PENDING_OP_TYPE.ORDER_MODIFICATION, orderId: 'o1', createdAt: 200,
  });

  assert.equal(canCancelPendingOp(first, [first, second]), false);
  assert.equal(
    getPendingOpCancelBlockReason(first, [first, second]),
    'مرتبط بتعديل لاحق على نفس الطلب',
  );
  assert.equal(canCancelPendingOp(second, [first, second]), true);
});

test('a queued code is independent and always cancellable', () => {
  const code = op({ type: PENDING_OP_TYPE.PROMO_CODE, code: 'WZ-1234' });

  assert.equal(getPendingOpChain(code), null);
  assert.equal(canCancelPendingOp(code, [code]), true);
});

test('a queued code says it is waiting on verification, not on an order', () => {
  const code = op({ type: PENDING_OP_TYPE.PROMO_CODE, code: 'WZ-1234' });

  assert.equal(getPendingOpTypeLabel(code), 'كود نقاط');
  assert.equal(getPendingOpSubtitle(code), 'WZ-1234');
  assert.equal(
    getPendingOrderStatusLabel(code, { online: false }),
    'بانتظار الإنترنت للتحقق من الكود',
  );
});

test('a queued modification names the action it is waiting to perform', () => {
  const mod = op({
    type: PENDING_OP_TYPE.ORDER_MODIFICATION,
    orderId: 'o1',
    orderNumber: 'WZ-1001',
    action: 'replace',
  });

  assert.equal(getPendingOpTypeLabel(mod), 'تعديل طلب');
  assert.equal(getPendingOpSubtitle(mod), 'طلب WZ-1001 · استبدال المنتجات غير المتوفرة');
});

test('technical failures are replaced with a sentence a customer can read', () => {
  const technical = op({
    type: PENDING_OP_TYPE.PROMO_CODE,
    status: PENDING_ORDER_STATUS.FAILED,
    lastError: 'Network Error',
  });
  const fromServer = op({
    type: PENDING_OP_TYPE.PROMO_CODE,
    status: PENDING_ORDER_STATUS.FAILED,
    lastError: 'الكود غير صالح أو منتهي الصلاحية',
  });

  assert.equal(
    getPendingOpErrorMessage(technical),
    'تعذّر التحقق من الكود حالياً. سنحاول مجدداً عند توفر الإنترنت.',
  );
  assert.equal(getPendingOpErrorMessage(fromServer), 'الكود غير صالح أو منتهي الصلاحية');
});

test('an operation that has not failed shows no error at all', () => {
  assert.equal(getPendingOpErrorMessage(op({ lastError: 'boom' })), null);
});

test('a rate-limited entry waits for a manual send', () => {
  assert.equal(
    isAutoRetryablePendingOrder(op({ status: PENDING_ORDER_STATUS.FAILED, lastStatusCode: 429 })),
    false,
  );
  assert.equal(
    isAutoRetryablePendingOrder(op({ status: PENDING_ORDER_STATUS.FAILED, lastStatusCode: 503 })),
    true,
  );
});
